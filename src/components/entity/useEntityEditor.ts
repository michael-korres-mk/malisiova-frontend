import { useCallback, useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import api from '@/lib/api'
import type { Entity } from './types'

export type EntityMode = 'insert' | 'edit' | 'view'

/** Search parameters shared by the edit screens: ?view=true (read-only), ?insert=true, ?duplicate=1. */
export interface EntitySearch {
  view?: boolean
  insert?: boolean
  duplicate?: boolean
}

const truthy = (value: unknown) => value === true || value === 'true' || value === 1 || value === '1'

export function validateEntitySearch(search: Record<string, unknown>): EntitySearch {
  return {
    view: truthy(search.view) || undefined,
    insert: truthy(search.insert) || undefined,
    duplicate: truthy(search.duplicate) || undefined,
  }
}

/** A numeric id from the search string (e.g. ?department=5), or undefined. */
export function searchId(value: unknown): number | undefined {
  const id = Number(value)
  return value != null && value !== '' && Number.isInteger(id) && id > 0 ? id : undefined
}

export function modeOf(id: string | number | undefined, search: EntitySearch): EntityMode {
  if (search.view) return 'view'
  return id && !search.duplicate ? 'edit' : 'insert'
}

export interface EntityEditorOptions {
  /** API resource, e.g. "announcements": loaded from `${endpoint}/${id}`, saved to `endpoint`. */
  endpoint: string
  id?: string | number
  /** Load from another path (e.g. "attendance/sheet"), with these query parameters. */
  loadPath?: string
  loadParams?: Record<string, unknown>
  /** Fully custom load (e.g. a record merged with its class roster); `loadKey` identifies what it loads. */
  load?: () => Promise<Entity>
  loadKey?: unknown[]
  /** Whether to load now (default: when there is an id, or always with a custom load / path). */
  loadEnabled?: boolean
  duplicate?: boolean
  initial?: Entity
  /** Loaded record → form state. */
  editTransformation?: (entity: Entity) => Entity
  /** Form state → request body. */
  dataTransformation?: (entity: Entity) => Entity
  /** Save to another path / with a fixed method (default: PUT when the body has an id, else POST). */
  savePath?: string
  saveMethod?: 'post' | 'put'
  /** After saving, the form shows the record as the API returned it (for screens that stay put). */
  applyResponse?: boolean
}

/** Loads one record of an API resource into form state, tracks changes and saves it (POST new, PUT existing). */
export function useEntityEditor({
  endpoint, id, loadPath, loadParams, load, loadKey = [], loadEnabled, duplicate, initial = {},
  editTransformation = e => e, dataTransformation = e => e, savePath, saveMethod, applyResponse,
}: EntityEditorOptions) {
  const queryClient = useQueryClient()
  const [entity, setEntity] = useState<Entity>(initial)
  const [snapshot, setSnapshot] = useState(() => JSON.stringify(initial))
  const [saving, setSaving] = useState(false)
  const [synced, setSynced] = useState<unknown>(undefined)

  const path = loadPath ?? `${endpoint}/${id}`
  const enabled = loadEnabled ?? (!!id || !!load || !!loadPath)
  const query = useQuery({
    queryKey: ['entity', endpoint, path, String(id), loadParams, ...loadKey],
    queryFn: async () => (load ? load() : (await api.get<Entity>(path, { params: loadParams })).data),
    enabled,
    staleTime: 0,
  })

  const show = (record: Entity, clean: boolean) => {
    setEntity(record)
    setSnapshot(clean ? JSON.stringify(record) : '')
  }

  // A newly loaded record replaces the form state (adjusted while rendering, so no stale frame is shown).
  if (query.data !== undefined && query.data !== synced) {
    setSynced(query.data)
    const next = editTransformation(structuredClone(query.data))
    if (duplicate) delete next.id
    show(next, !duplicate)
  }

  const setField = useCallback((field: string, value: unknown) => setEntity(current => ({ ...current, [field]: value })), [])

  /** Saves the record; `transform` adjusts the request body (e.g. "publish" instead of "draft"). */
  const save = async (transform?: (body: Entity) => Entity) => {
    setSaving(true)
    try {
      const prepared = dataTransformation(structuredClone(entity))
      const body = transform ? transform(prepared) : prepared
      const method = saveMethod ?? (body.id ? 'put' : 'post')
      const response = await api[method]<Entity>(savePath ?? endpoint, body)
      if (applyResponse && response.data) {
        show(editTransformation(structuredClone(response.data)), true)
      } else {
        setSnapshot(JSON.stringify(entity))
      }
      queryClient.invalidateQueries({ queryKey: ['entities', endpoint] })
      queryClient.invalidateQueries({ queryKey: ['entity', endpoint] })
      return response.data
    } finally {
      setSaving(false)
    }
  }

  return {
    entity,
    setEntity,
    setField,
    save,
    saving,
    loading: query.isLoading,
    /** An existing record is still on its way: there is nothing to show yet. */
    opening: query.isLoading && synced === undefined && !!id,
    loadError: query.error,
    loaded: !enabled || !!query.data,
    dirty: JSON.stringify(entity) !== snapshot,
  }
}

export type EntityEditor = ReturnType<typeof useEntityEditor>
