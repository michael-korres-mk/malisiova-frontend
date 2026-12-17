import { beforeEach, describe, expect, it, vi } from 'vitest'
import { screen, waitFor, within } from '@testing-library/react'
import api from '@/lib/api'
import { session } from '@/lib/session'
import { successToast } from '@/lib/toast'
import { renderPage } from '@/test/render'
import MissingMakeups from './MissingMakeups'

vi.mock('@/lib/api', async importOriginal => ({
  ...(await importOriginal<object>()),
  default: { get: vi.fn(), post: vi.fn(), put: vi.fn(), delete: vi.fn() },
}))
vi.mock('@/lib/toast', () => ({ successToast: vi.fn(), errorToast: vi.fn(), toastApiError: vi.fn() }))

const ref = (id: number, title: string) => ({ id, title, enabled: true })
const canceled = {
  id: 3, date: '2026-12-21', startTime: '16:00', endTime: '16:45', kind: 'REGULAR', status: 'CANCELED', detached: true, slotId: 2,
  originalDate: '2026-12-21', group: ref(6, 'Α2'), lesson: ref(3, 'Μαθηματικά'), teacher: ref(4, 'Καθηγητής'), room: null,
  cancelReason: 'Ασθένεια', version: 1, addedStudentIds: [], removedStudentIds: [], violations: [],
}
const time = (date: string, startTime: string, endTime: string, softCodes: string[] = []) => ({ date, startTime, endTime, room: ref(7, 'Αίθουσα 3'), softCodes })
const preview = {
  operations: [{ position: 1, type: 'ADD_SESSION', sessionId: null, label: 'Μαθηματικά — Α2', before: '', after: 'Τρίτη 22/12/2026 15:30–16:15, αναπλήρωση' }],
  violations: [], overrideReasonRequired: false, recipients: [{ person: ref(4, 'Καθηγητής'), role: 'TEACHER' }], availableActions: ['applyDirect'],
}

beforeEach(() => {
  vi.resetAllMocks()
  session.setState({ profile: { id: 1, userType: 'STAFF', students: [], school: { id: 9, title: 'Κέντρο' },
    authorities: ['program_view', 'program_changes_view', 'program_changes_edit'].map(authority => ({ authority })) } } as never)
  const answers: Record<string, unknown> = {
    'v1/program/makeups/missing': [canceled], 'v1/program/rooms': [ref(7, 'Αίθουσα 3')], 'v1/groups': [], 'v1/teachers': [ref(4, 'Καθηγητής')],
    'v1/program/suggestions': [time('2026-12-22', '15:30', '16:15'), time('2026-12-21', '15:15', '16:00', ['PERSON_PREFERS_NOT']),
      time('2026-12-21', '15:30', '16:15'), time('2026-12-21', '15:45', '16:30'), time('2026-12-21', '16:00', '16:45'), time('2026-12-21', '16:15', '17:00')],
  }
  vi.mocked(api.get).mockImplementation(path =>
    path in answers ? Promise.resolve({ data: answers[path] }) : Promise.reject(new Error(`Unexpected GET ${path}`)))
})

describe('missing makeups', () => {
  it('schedules the makeup of a canceled lesson at a free time', async () => {
    vi.mocked(api.post).mockImplementation(path => Promise.resolve({ data: path === 'v1/program/changes/preview' ? preview : { id: 9 } }))
    const { user } = await renderPage(<MissingMakeups />, { path: '/admin/program-makeups' })
    const row = await screen.findByRole('row', { name: /Α2/ })
    expect(within(row).getByText('Ασθένεια')).toBeInTheDocument()
    await user.click(within(row).getByRole('button', { name: 'Προγραμματισμός αναπλήρωσης' }))

    const dialog = await screen.findByRole('dialog', { name: 'Αναπλήρωση μαθήματος' })
    expect(within(dialog).getByText(/Αναπληρώνει το μάθημα Μαθηματικά του τμήματος Α2 της 21\/12\/2026/)).toBeInTheDocument()
    expect(within(dialog).queryByRole('combobox', { name: 'Τμήμα' })).not.toBeInTheDocument()
    await user.click(within(dialog).getByRole('button', { name: 'Βρείτε ελεύθερες ώρες' }))
    await waitFor(() => expect(api.get).toHaveBeenCalledWith('v1/program/suggestions', { params: expect.objectContaining({
      groupId: 6, lessonId: 3, teacherId: 4, limit: 50, perDay: 4 }) }))
    // Grouped by day, at most four a day, with their hints.
    const times = within(dialog).getByRole('region', { name: 'Ελεύθερες ώρες' })
    const days = within(times).getAllByRole('listitem')
    expect(days.map(day => within(day).getAllByRole('button').length)).toEqual([4, 1])
    expect(within(days[0]).getByRole('button', { name: /15:15–16:00, Αίθουσα 3 \(.+\)/ })).toBeInTheDocument()

    await user.click(within(times).getByRole('button', { name: 'Τρίτη 22/12/2026, 15:30–16:15, Αίθουσα 3' }))
    await waitFor(() => expect(api.post).toHaveBeenCalledWith('v1/program/changes/preview', { operations: [{
      type: 'ADD_SESSION', groupId: 6, lessonId: 3, teacherId: 4, roomId: 7, date: '2026-12-22', startTime: '15:30', endTime: '16:15', makeupForId: 3 }] }))
    expect(await within(dialog).findByText('Καμία σύγκρουση')).toBeInTheDocument()
    await user.click(within(dialog).getByRole('button', { name: 'Προγραμματισμός αναπλήρωσης' }))
    await waitFor(() => expect(api.post).toHaveBeenCalledWith('v1/program/changes', expect.objectContaining({
      operations: [expect.objectContaining({ type: 'ADD_SESSION', makeupForId: 3, date: '2026-12-22' })], notifyPeople: true,
    }), expect.anything()))
    expect(successToast).toHaveBeenCalledWith('Η αναπλήρωση προγραμματίστηκε')
  })

  it('says so when every canceled lesson has a makeup', async () => {
    vi.mocked(api.get).mockResolvedValue({ data: [] })
    await renderPage(<MissingMakeups />, { path: '/admin/program-makeups' })
    expect(await screen.findByText('Κάθε ακυρωμένο μάθημα έχει αναπλήρωση')).toBeInTheDocument()
  })
})
