import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import dayjs from 'dayjs'
import type { components } from '@/api/v1'
import api from '@/lib/api'
import { useSession } from '@/lib/session'
import { RIGHTS } from '@/lib/rights'
import { holdsAny } from '@/lib/access'
import { OFFICE_KEY } from './queries'

/** Office notes API (COM-NOTE-001): shared by everyone at the active center with the notes right. */
const NOTES = 'v1/office/notes'

export type NotePriority = components['schemas']['OfficeNotePriority']
export type OfficeNote = components['schemas']['OfficeNoteView']
export type NoteRequest = components['schemas']['SaveOfficeNoteRequest']
type NoteCounts = components['schemas']['OfficeNoteCounts']

/** Open notes first by priority (SOS before tasks), then by due time (none last), then newest. */
export const noteOrder = (a: OfficeNote, b: OfficeNote) =>
  Number(a.done) - Number(b.done)
  || (a.priority === b.priority ? 0 : a.priority === 'SOS' ? -1 : 1)
  || (a.dueAt ?? '9999').localeCompare(b.dueAt ?? '9999')
  || b.createdAt.localeCompare(a.createdAt)

const fetchNotes = async (withDone: boolean) =>
  (await api.get<OfficeNote[]>(NOTES, { params: { includeDone: withDone } })).data.sort(noteOrder)

/** The note as stored now (null when it was deleted), e.g. after a save was refused as stale. */
export function useLatestNote() {
  const queryClient = useQueryClient()
  return async (id: number) => {
    const notes = await queryClient.fetchQuery({ queryKey: [OFFICE_KEY, 'notes', true], queryFn: () => fetchNotes(true), staleTime: 0 })
    void queryClient.invalidateQueries({ queryKey: [OFFICE_KEY, 'notes'] })
    return notes.find(note => note.id === id) ?? null
  }
}

/** The center's notes: open only, or with the done ones too. */
export function useNotes(withDone = false) {
  const { hasAuthority } = useSession()
  return useQuery({
    queryKey: [OFFICE_KEY, 'notes', withDone],
    queryFn: () => fetchNotes(withDone),
    enabled: holdsAny(RIGHTS.notes, hasAuthority),
  })
}

/** Open SOS notes and open tasks, for the sidebar counter and the summary card. */
export function useNoteCounts() {
  const { hasAuthority } = useSession()
  const counts = useQuery({
    queryKey: [OFFICE_KEY, 'notes', 'counts'],
    queryFn: async () => (await api.get<NoteCounts>(`${NOTES}/counts`)).data,
    enabled: holdsAny(RIGHTS.notes, hasAuthority),
    refetchInterval: 120_000,
  })
  return { loaded: !!counts.data, sos: counts.data?.openSos ?? 0, tasks: counts.data?.openTasks ?? 0 }
}

export function useNoteMutations() {
  const queryClient = useQueryClient()
  const refresh = () => queryClient.invalidateQueries({ queryKey: [OFFICE_KEY, 'notes'] })
  return {
    save: useMutation({
      mutationFn: async ({ id, request }: { id?: number, request: NoteRequest }) =>
        (id ? await api.put<OfficeNote>(`${NOTES}/${id}`, request) : await api.post<OfficeNote>(NOTES, request)).data,
      onSuccess: refresh,
    }),
    setDone: useMutation({
      mutationFn: async ({ note, done }: { note: OfficeNote, done: boolean }) =>
        (await api.put<OfficeNote>(`${NOTES}/${note.id}/done`, { done })).data,
      onSuccess: refresh,
    }),
    remove: useMutation({
      mutationFn: async (note: OfficeNote) => { await api.delete(`${NOTES}/${note.id}`) },
      onSuccess: refresh,
    }),
  }
}

/** "Due today 17:00", "Due tomorrow", "Due 21/12 09:00": short, for the timeline and the table. */
export function useDueText() {
  const { t } = useTranslation()
  return (note: OfficeNote) => {
    if (!note.dueAt) return ''
    const due = dayjs(note.dueAt)
    const time = due.format('HH:mm') === '00:00' ? '' : ` ${due.format('HH:mm')}`
    if (due.isSame(dayjs(), 'day')) return `${t('Due today')}${time}`
    if (due.isSame(dayjs().add(1, 'day'), 'day')) return `${t('Due tomorrow')}${time}`
    return `${t('Due')} ${due.format('DD/MM')}${time}`
  }
}
