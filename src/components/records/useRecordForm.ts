import { createContext, useCallback, useEffect, useEffectEvent, useRef, useState } from 'react'
import { useForm, useWatch, type Resolver, type UseFormReturn } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import api from '@/lib/api'
import { recordSchema } from './fields'
import type { RecordSearch } from './searchParams'
import type { FieldConfig, RecordData } from './types'

/** How a record screen opens: a new record, an existing one to change, or one to read. */
export type FormMode = 'new' | 'edit' | 'view'

export function modeOf(id: string | number | undefined, search: RecordSearch): FormMode {
  if (search.mode === 'view') return 'view'
  return id && search.mode !== 'copy' ? 'edit' : 'new'
}

export interface RecordFormOptions {
  /** API resource, e.g. "announcements": loaded from `${endpoint}/${id}`, saved to `endpoint`. */
  endpoint: string
  id?: string | number
  /** Load from another path (e.g. "attendance/sheet"), with these query parameters. */
  loadPath?: string
  loadParams?: Record<string, unknown>
  /** Fully custom load (e.g. a record merged with its class roster); `loadKey` identifies what it loads. */
  load?: () => Promise<RecordData>
  loadKey?: unknown[]
  /** Whether to load now (default: when there is an id, or always with a custom load / path). */
  loadEnabled?: boolean
  /** Start a new record from a copy of the loaded one (its id dropped). */
  copy?: boolean
  /** The form's values before anything has loaded (and what a new record starts from). */
  initial?: RecordData
  /** Loaded record → form values. */
  toForm?: (record: RecordData) => RecordData
  /** Form values → request body. */
  toRequest?: (record: RecordData) => RecordData
  /** Save to another path / with a fixed method (default: PUT when the body has an id, else POST). */
  savePath?: string
  saveMethod?: 'post' | 'put'
  /** After saving, the form shows the record as the API returned it (for screens that stay put). */
  applyResponse?: boolean
}

const same = (record: RecordData) => record

/** Writes the properties of `updated` that differ from the form's values (marking them changed). */
export function applyRecord(form: UseFormReturn<RecordData>, updated: RecordData) {
  const current = form.getValues()
  const shouldValidate = form.formState.submitCount > 0
  for (const [key, value] of Object.entries(updated)) {
    if (value !== current[key]) form.setValue(key, value, { shouldDirty: true, shouldValidate })
  }
}

/**
 * Called by the inputs of a record form after the user changes a value (e.g. to reset fields that depend on it).
 * Outside a RecordForm nothing else happens.
 */
export const RecordChangeContext = createContext<(name: string, value: unknown) => void>(() => undefined)

/**
 * One record of an API resource in a React Hook Form: loaded with TanStack Query and `reset` into the form,
 * validated with the Zod schema of the fields on screen, saved with POST (new) or PUT (existing).
 */
export function useRecordForm({
  endpoint, id, loadPath, loadParams, load, loadKey = [], loadEnabled, copy, initial = {},
  toForm = same, toRequest = same, savePath, saveMethod, applyResponse,
}: RecordFormOptions) {
  const queryClient = useQueryClient()
  // The fields on screen (set by RecordForm): the schema is built from them, with the values it validates.
  const fields = useRef<FieldConfig[]>([])
  const resolver: Resolver<RecordData> = useCallback(
    (values, context, options) => zodResolver(recordSchema(fields.current, values), undefined, { raw: true })(values, context, options),
    [],
  )
  const form = useForm<RecordData>({ defaultValues: initial, mode: 'all', resolver })
  const record = useWatch({ control: form.control }) as RecordData
  const [saving, setSaving] = useState(false)
  const [synced, setSynced] = useState<unknown>(undefined)

  const path = loadPath ?? `${endpoint}/${id}`
  const enabled = loadEnabled ?? (!!id || !!load || !!loadPath)
  const query = useQuery({
    queryKey: ['record', endpoint, path, String(id), loadParams, ...loadKey],
    queryFn: async () => (load ? load() : (await api.get<RecordData>(path, { params: loadParams })).data),
    enabled,
    staleTime: 0,
  })

  // A newly loaded record replaces the form's values; a copy stays "changed" so it can be saved as a new record.
  const show = useEffectEvent((data: RecordData) => {
    const next = toForm(structuredClone(data))
    if (copy) {
      delete next.id
      form.reset(next, { keepDefaultValues: true })
    } else {
      form.reset(next)
    }
    setSynced(data)
  })
  useEffect(() => {
    // Syncs the form with an external source (the query cache); `synced` marks when the loaded record is on screen.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (query.data !== undefined) show(query.data)
  }, [query.data])

  /** Saves the record; `transform` adjusts the request body (e.g. "publish" instead of "draft"). */
  const save = async (transform?: (body: RecordData) => RecordData) => {
    setSaving(true)
    try {
      const values = form.getValues()
      const prepared = toRequest(structuredClone(values))
      const body = transform ? transform(prepared) : prepared
      const method = saveMethod ?? (body.id ? 'put' : 'post')
      const response = await api[method]<RecordData>(savePath ?? endpoint, body)
      form.reset(applyResponse && response.data ? toForm(structuredClone(response.data)) : values)
      queryClient.invalidateQueries({ queryKey: ['records', endpoint] })
      queryClient.invalidateQueries({ queryKey: ['record', endpoint] })
      return response.data
    } finally {
      setSaving(false)
    }
  }

  return {
    form,
    /** The form's current values (re-rendering as they change). */
    record,
    /** Tells the form which fields are on screen, so validation follows them. */
    setFields: (onScreen: FieldConfig[]) => {
      fields.current = onScreen
    },
    /** Writes several values at once (e.g. what a group action returned). */
    setValues: (updated: RecordData) => applyRecord(form, updated),
    save,
    saving,
    loading: query.isLoading || (query.data !== undefined && synced !== query.data),
    /** An existing record is still on its way: there is nothing to show yet. */
    opening: enabled && !!id && synced === undefined && !query.error,
    loadError: query.error,
    loaded: !enabled || !!query.data,
    dirty: form.formState.isDirty,
  }
}

export type RecordEditor = ReturnType<typeof useRecordForm>
