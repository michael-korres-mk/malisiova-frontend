import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createEvent, fireEvent, screen, waitFor, within } from '@testing-library/react'
import api from '@/lib/api'
import { session } from '@/lib/session'
import { successToast } from '@/lib/toast'
import { renderPage } from '@/test/render'
import ProgramCalendar from './ProgramCalendar'
import ChangeHistory from './ChangeHistory'

vi.mock('@/lib/api', async importOriginal => ({
  ...(await importOriginal<object>()),
  default: { get: vi.fn(), post: vi.fn(), put: vi.fn(), delete: vi.fn() },
}))
vi.mock('@/lib/toast', () => ({ successToast: vi.fn(), errorToast: vi.fn(), toastApiError: vi.fn() }))

const ref = (id: number, title: string) => ({ id, title, enabled: true })
const session12 = {
  id: 'session:12', type: 'SESSION', date: '2026-12-21', startTime: '16:00', endTime: '16:45', title: 'Μαθηματικά — Α1',
  resourceIds: ['group:5', 'teacher:4'], state: 'SCHEDULED', colorKey: 'lesson:3', badges: [],
  refs: { sessionId: 12, slotId: 1, groupId: 5, lessonId: 3, teacherId: 4, roomId: null },
  availableActions: ['open', 'move', 'resize', 'cancel'], version: 0, published: true,
}
const calendar = {
  timeZone: 'Europe/Athens', range: { from: '2026-12-21', to: '2026-12-27' }, grid: { minutes: 5, dayStart: '15:00', dayEnd: '21:00' },
  resources: [{ id: 'group:5', type: 'GROUP', title: 'Α1', colorKey: 'group:5' }, { id: 'teacher:4', type: 'TEACHER', title: 'Καθηγητής', colorKey: 'teacher:4' }],
  items: [session12], background: [],
}
const publication = { schoolYear: ref(1, '2026-2027'), status: 'PUBLISHED', publishedAt: '2026-12-17T10:00:00', publishedBy: ref(2, 'Admin'),
  slotsWithHardConflicts: 0, slotsWithSoftConflicts: 0, collectingUntil: null }
const clash = { code: 'ROOM_CLASH', severity: 'HARD', message: 'Η αίθουσα έχει άλλο μάθημα', slotIds: [], sessionIds: [], studentIds: [], meetingIds: [] }
const preview = (type: string, before: string, after: string, violations: object[] = []) => ({
  operations: [{ position: 1, type, sessionId: 12, label: 'Μαθηματικά — Α1', before, after }],
  violations, overrideReasonRequired: violations.length > 0,
  recipients: [{ person: ref(4, 'Καθηγητής'), role: 'TEACHER' }, { person: ref(30, 'Γονέας'), role: 'GUARDIAN' }],
  availableActions: ['applyDirect'],
})
const change = {
  id: 41, schoolYear: ref(1, '2026-2027'), mode: 'DIRECT', status: 'APPLIED', note: 'Εκδρομή', overrideReason: null,
  operations: [{ position: 1, type: 'MOVE_SESSION', sessionId: 12, label: 'Μαθηματικά — Α1', before: 'Δευ 21/12 16:00–16:45', after: 'Τετ 23/12 17:00–17:45' }],
  notified: 3, createdBy: ref(2, 'Admin'), createdAt: '2026-12-17T11:30:00', revertsId: null, revertedById: null, revertible: true,
  violations: [], respondBy: null, revision: 1, stage: null, finalizeReason: null, closedBy: null, closedAt: null, responses: [],
  studentCounts: null, availableActions: ['revert'], stepCount: 1, hourTimingId: null, relatedIds: [],
}
const notice = { id: 5, recipient: ref(30, 'Γονέας'), label: 'Μαθηματικά — Α1', before: 'Δευ 16:00', after: 'Τετ 17:00',
  lessonDate: '2026-12-21', dueAt: '2026-12-17T11:40:00', digest: false }

beforeEach(() => {
  vi.resetAllMocks()
  session.setState({ profile: { id: 1, userType: 'STAFF', students: [], school: { id: 9, title: 'Κέντρο' },
    authorities: ['program_view', 'program_edit', 'program_changes_view', 'program_changes_edit'].map(authority => ({ authority })) } } as never)
  const answers: Record<string, unknown> = {
    'v1/program/calendar': calendar, 'v1/program/publication': publication, 'v1/program/rooms': [ref(7, 'Αίθουσα 1')],
    'v1/groups': [], 'v1/teachers': [ref(4, 'Καθηγητής')], 'v1/program/changes': [change], 'v1/program/notices': [notice],
  }
  vi.mocked(api.get).mockImplementation(path =>
    path in answers ? Promise.resolve({ data: answers[path] }) : Promise.reject(new Error(`Unexpected GET ${path}`)))
})

describe('changes to the published program', () => {
  it('changes the room of one lesson after a preview, with a reason for its conflict', async () => {
    vi.mocked(api.post).mockImplementation(path => Promise.resolve({
      data: path === 'v1/program/changes/preview' ? preview('CHANGE_ROOM', 'χωρίς αίθουσα', 'Αίθουσα 1', [clash]) : change,
    }))
    const { user } = await renderPage(<ProgramCalendar />, { path: '/admin/program?week=2026-12-21' })
    await user.click(await screen.findByRole('button', { name: /16:00–16:45 · Μαθηματικά — Α1/ }))
    await user.click(within(await screen.findByRole('dialog')).getByRole('button', { name: 'Αλλαγή' }))
    const dialog = await screen.findByRole('dialog', { name: /Αλλαγή μαθήματος/ })
    await user.click(within(dialog).getByRole('combobox', { name: /Αίθουσα/ }))
    await user.click(screen.getByRole('option', { name: 'Αίθουσα 1' }))

    expect(await within(dialog).findByText(/Η αίθουσα έχει άλλο μάθημα/)).toBeInTheDocument()
    expect(api.post).toHaveBeenCalledWith('v1/program/changes/preview', { operations: [{ type: 'CHANGE_ROOM', sessionId: 12, roomId: 7 }] })
    expect(within(dialog).getByText(/χωρίς αίθουσα → Αίθουσα 1/)).toBeInTheDocument()
    const apply = within(dialog).getByRole('button', { name: 'Εφαρμογή αλλαγής' })
    expect(apply).toBeDisabled()

    await user.type(within(dialog).getByRole('textbox', { name: /Γιατί εφαρμόζεται/ }), 'Μόνο αυτή τη φορά')
    await user.click(within(dialog).getByRole('checkbox', { name: /Γονέας/ }))
    await user.click(apply)
    await waitFor(() => expect(successToast).toHaveBeenCalledWith('Η αλλαγή εφαρμόστηκε'))
    expect(api.post).toHaveBeenCalledWith('v1/program/changes', {
      operations: [{ type: 'CHANGE_ROOM', sessionId: 12, roomId: 7 }], note: null, overrideReason: 'Μόνο αυτή τη φορά',
      notifyPeople: true, excludedRecipientIds: [30], sendNow: false,
    }, { headers: { 'idempotency-key': expect.any(String) } })
  })

  it('moves a lesson by dragging it to another day and time', async () => {
    vi.mocked(api.post).mockResolvedValue({ data: preview('MOVE_SESSION', 'Δευ 16:00–16:45', 'Τετ 17:00–17:45') })
    const { container } = await renderPage(<ProgramCalendar />, { path: '/admin/program?week=2026-12-21' })
    const lesson = await screen.findByRole('button', { name: /Μαθηματικά — Α1/ })
    expect(lesson).toHaveAttribute('draggable', 'true')
    const wednesday = container.querySelectorAll('.mv-calendar__day')[2] as HTMLElement
    // jsdom's drag events carry no pointer position: give them one.
    const drag = (type: 'dragStart' | 'dragOver' | 'drop', target: HTMLElement, clientY: number) => {
      const event = createEvent[type](target, { dataTransfer: { setData: vi.fn(), effectAllowed: '' } })
      Object.defineProperty(event, 'clientY', { value: clientY })
      fireEvent(target, event)
    }
    drag('dragStart', lesson, 0)
    drag('dragOver', wednesday, 132)
    drag('drop', wednesday, 132)

    const dialog = await screen.findByRole('dialog', { name: /Αλλαγή μαθήματος/ })
    await waitFor(() => expect(api.post).toHaveBeenCalledWith('v1/program/changes/preview', {
      operations: [{ type: 'MOVE_SESSION', sessionId: 12, date: '2026-12-23', startTime: '17:00', endTime: '17:45' }],
    }))
    expect(await within(dialog).findByText(/Δευ 16:00–16:45 → Τετ 17:00–17:45/)).toBeInTheDocument()
  })

  it('cancels every week from this one by ending the weekly lesson', async () => {
    vi.mocked(api.post).mockResolvedValue({ data: preview('END_SLOT_FROM', 'Δευτέρα 16:00–16:45', 'έως 20/12/2026') })
    const { user } = await renderPage(<ProgramCalendar />, { path: '/admin/program?week=2026-12-21' })
    await user.click(await screen.findByRole('button', { name: /Μαθηματικά — Α1/ }))
    await user.click(within(await screen.findByRole('dialog')).getByRole('button', { name: 'Αλλαγή' }))
    const dialog = await screen.findByRole('dialog', { name: /Αλλαγή μαθήματος/ })
    await user.click(within(dialog).getByRole('button', { name: 'Ακύρωση μαθήματος' }))
    await user.click(within(dialog).getByRole('button', { name: 'Τέλος από αυτή την εβδομάδα' }))
    await waitFor(() => expect(api.post).toHaveBeenCalledWith('v1/program/changes/preview', {
      operations: [{ type: 'END_SLOT_FROM', slotId: 1, fromDate: '2026-12-21' }],
    }))
    expect(await within(dialog).findByRole('button', { name: 'Εφαρμογή αλλαγής' })).toBeEnabled()
  })

  it('lists the changes and the waiting notices, sends them and undoes a change', async () => {
    vi.mocked(api.post).mockImplementation(path => Promise.resolve({ data: path === 'v1/program/notices/send' ? { notifications: 1 } : change }))
    const { user } = await renderPage(<ChangeHistory />, { path: '/admin/program-changes' })
    expect(await screen.findByText(/Δευ 21\/12 16:00–16:45 → Τετ 23\/12 17:00–17:45/)).toBeInTheDocument()
    expect(screen.getByText('Μετακίνηση')).toBeInTheDocument()
    expect(screen.getByText('Αποδέκτες ειδοποίησης: 3')).toBeInTheDocument()
    const notices = screen.getByRole('region', { name: 'Ειδοποιήσεις σε αναμονή' })
    expect(within(notices).getByText(/φεύγει στις 11:40/)).toBeInTheDocument()

    await user.click(within(notices).getByRole('button', { name: 'Αποστολή τώρα' }))
    await waitFor(() => expect(successToast).toHaveBeenCalledWith('Στάλθηκε 1 ειδοποίηση'))

    await user.click(screen.getByRole('button', { name: 'Αναίρεση' }))
    const dialog = await screen.findByRole('dialog', { name: 'Αναίρεση αλλαγής 41' })
    await user.click(within(dialog).getByRole('button', { name: 'Αναίρεση' }))
    await waitFor(() => expect(api.post).toHaveBeenCalledWith('v1/program/changes/41/revert', { overrideReason: null, notifyPeople: true }))
    expect(successToast).toHaveBeenCalledWith('Η αλλαγή αναιρέθηκε')
  })
})
