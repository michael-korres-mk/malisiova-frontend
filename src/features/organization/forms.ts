import { useQuery, useQueryClient } from '@tanstack/react-query'
import api, { type Page } from '@/lib/api'
import { useSession } from '@/lib/session'
import type { Option, RecordData } from '@/components/records/types'
import { useRecordForm, type RecordFormOptions } from '@/components/records/useRecordForm'

interface V1FormOptions extends Pick<RecordFormOptions, 'endpoint' | 'id' | 'initial' | 'toForm' | 'toRequest' | 'load' | 'loadKey'> {
  /** After a successful save, with the API's answer and the form's values (e.g. a second request). */
  afterSave?: (saved: RecordData, values: RecordData) => Promise<unknown>
}

/**
 * A record of the `/v1` API in a form: created with POST to the collection, changed with PUT to `{endpoint}/{id}`.
 * Saving also refreshes the reference lists (school years, groups…) other screens pick from.
 */
export function useV1Form({ endpoint, id, afterSave, toRequest = record => record, ...options }: V1FormOptions) {
  const queryClient = useQueryClient()
  const editor = useRecordForm({
    ...options,
    endpoint,
    id,
    toRequest: ({ id: _id, ...record }) => toRequest(record),
    savePath: id ? `${endpoint}/${id}` : endpoint,
    saveMethod: id ? 'put' : 'post',
  })
  return {
    ...editor,
    save: async (transform?: (body: RecordData) => RecordData) => {
      const values = editor.form.getValues()
      const saved = await editor.save(transform)
      await afterSave?.(saved, values)
      await queryClient.invalidateQueries({ queryKey: ['lookup'] })
      return saved
    },
  }
}

/** Loads one record from a `/v1` list that has no `GET {id}` (school years, lessons, grade levels). */
export const loadFromList = (path: string, id: string | undefined) => async (): Promise<RecordData> => {
  const rows = (await api.get<RecordData[]>(path)).data
  const row = rows.find(item => String(item.id) === String(id))
  if (!row) throw new Error(`No ${path} ${id}`)
  return row
}

/** Page size that holds every row of a short list (students of a centre, its staff). */
export const ALL = 1000

interface UserRow {
  id: number
  firstName?: string
  lastName?: string
}

/** Users of one type (STAFF: teachers, GUARDIAN: parents) as "Surname Name" options; needs users_view. */
export function useUserOptions(userType: 'STAFF' | 'GUARDIAN', enabled = true) {
  const { hasAuthority } = useSession()
  const users = useQuery({
    queryKey: ['lookup', 'users/search', userType],
    queryFn: async () => (await api.get<Page<UserRow>>('users/search', {
      params: { userTypes: userType, enabled: true, page: 0, size: ALL, sort: 'lastName,asc' },
    })).data.content,
    enabled: enabled && hasAuthority('users_view'),
    staleTime: 10 * 60_000,
  })
  return (users.data ?? [])
    .map(user => ({ id: user.id, title: [user.lastName, user.firstName].filter(Boolean).join(' ') }))
    .sort((a, b) => a.title.localeCompare(b.title)) as Option[]
}

/** Id of a select value that may be an option object. */
export const idOf = (value: unknown) => (value == null || value === '' ? null : Number((value as Option)?.id ?? value))
