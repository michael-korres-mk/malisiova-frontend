import { beforeEach, describe, expect, it, vi } from 'vitest'
import { screen, waitFor, within } from '@testing-library/react'
import api from '@/lib/api'
import { session } from '@/lib/session'
import { successToast } from '@/lib/toast'
import { renderPage } from '@/test/render'
import ProgramCalendar from './ProgramCalendar'
import Proposals from './Proposals'

vi.mock('@/lib/api', async importOriginal => ({
  ...(await importOriginal<object>()),
  default: { get: vi.fn(), post: vi.fn(), put: vi.fn(), delete: vi.fn() },
}))
vi.mock('@/lib/toast', () => ({ successToast: vi.fn(), errorToast: vi.fn(), toastApiError: vi.fn() }))

const ref = (id: number, title: string) => ({ id, title, enabled: true })
const lesson = {
  id: 'session:12', type: 'SESSION', date: '2027-03-01', startTime: '16:00', endTime: '16:45', title: 'Μαθηματικά — Α1',
  resourceIds: ['group:5', 'teacher:4'], state: 'SCHEDULED', colorKey: 'lesson:3', badges: [],
  refs: { sessionId: 12, slotId: 1, groupId: 5, lessonId: 3, teacherId: 4, roomId: null }, availableActions: ['open'], version: 0, published: true,
}
const calendar = {
  timeZone: 'Europe/Athens', range: { from: '2027-03-01', to: '2027-03-07' }, grid: { minutes: 5, dayStart: '15:00', dayEnd: '21:00' },
  resources: [{ id: 'group:5', type: 'GROUP', title: 'Α1', colorKey: 'group:5' }, { id: 'teacher:4', type: 'TEACHER', title: 'Καθηγητής', colorKey: 'teacher:4' }],
  items: [lesson], background: [],
}
const response = (id: number, type: 'TEACHER' | 'STUDENT', person: number, title: string, answer: string, mine = false) => ({
  id, responderType: type, person: ref(person, title), answer, comment: null, channel: answer === 'PENDING' ? null : 'APP',
  answeredBy: null, answeredAt: null, mine,
})
const proposal = (responses: object[], extra: object = {}) => ({
  id: 50, schoolYear: ref(1, '2026-2027'), mode: 'RESPONSES', status: 'OPEN', note: 'Εκδρομή', overrideReason: null,
  operations: [{ position: 1, type: 'MOVE_SESSION', sessionId: 12, label: 'Μαθηματικά — Α1', before: 'Δευ 01/03 16:00–16:45', after: 'Τρι 02/03 17:00–17:45' }],
  notified: 0, createdBy: ref(2, 'Γραμματεία'), createdAt: '2027-02-20T10:00:00', revertsId: null, revertedById: null, revertible: false,
  violations: [], respondBy: '2027-02-25', revision: 1, stage: 'WAITING', finalizeReason: null, closedBy: null, closedAt: null,
  responses, studentCounts: { accepted: 0, declined: 0, pending: 3 }, availableActions: [], ...extra,
})

const signIn = (userType: string, authorities: string[]) => session.setState({ profile: {
  id: 1, userType, students: userType === 'GUARDIAN' ? [{ id: 70, title: 'Παιδί' }] : [], school: { id: 9, title: 'Κέντρο' },
  authorities: authorities.map(authority => ({ authority })),
} } as never)
const answer = (answers: Record<string, unknown>) => vi.mocked(api.get).mockImplementation(path =>
  path in answers ? Promise.resolve({ data: answers[path] }) : Promise.reject(new Error(`Unexpected GET ${path}`)))

beforeEach(() => {
  vi.resetAllMocks()
})

describe('proposals', () => {
  it('lets the secretariat ask those affected first instead of applying', async () => {
    signIn('STAFF', ['program_view', 'program_changes_view', 'program_changes_edit'])
    answer({
      'v1/program/calendar': { ...calendar, items: [{ ...lesson, availableActions: ['open', 'move', 'resize', 'cancel'] }] },
      'v1/program/publication': { schoolYear: ref(1, '2026-2027'), status: 'PUBLISHED', publishedAt: '2026-12-17T10:00:00', publishedBy: ref(2, 'Admin'),
        slotsWithHardConflicts: 0, slotsWithSoftConflicts: 0, collectingUntil: null },
      'v1/program/rooms': [], 'v1/groups': [], 'v1/teachers': [ref(4, 'Καθηγητής')],
    })
    vi.mocked(api.post).mockImplementation(path => Promise.resolve({ data: path === 'v1/program/changes/preview' ? {
      operations: [{ position: 1, type: 'MOVE_SESSION', sessionId: 12, label: 'Μαθηματικά — Α1', before: 'Δευ 16:00', after: 'Δευ 17:00' }],
      violations: [], overrideReasonRequired: false, recipients: [{ person: ref(4, 'Καθηγητής'), role: 'TEACHER' }], availableActions: ['applyDirect'],
    } : proposal([]) }))
    const { user } = await renderPage(<ProgramCalendar />, { path: '/admin/program?week=2027-03-01' })
    await user.click(await screen.findByRole('button', { name: /Μαθηματικά — Α1/ }))
    await user.click(within(await screen.findByRole('dialog')).getByRole('button', { name: 'Αλλαγή' }))
    const dialog = await screen.findByRole('dialog', { name: /Αλλαγή μαθήματος/ })
    await user.click(within(dialog).getByRole('button', { name: 'Ερώτηση πρώτα σε όσους αφορά' }))
    const start = within(dialog).getByLabelText('Έναρξη')
    await user.clear(start)
    await user.type(start, '17:00')
    expect(await within(dialog).findByText(/Ερωτώνται: Καθηγητής/)).toBeInTheDocument()
    const send = within(dialog).getByRole('button', { name: 'Αποστολή πρότασης' })
    expect(send).toBeDisabled()
    await user.type(within(dialog).getByRole('textbox', { name: /Γιατί προτείνεται/ }), 'Εκδρομή')
    await user.click(send)
    await waitFor(() => expect(successToast).toHaveBeenCalledWith('Η πρόταση στάλθηκε'))
    expect(api.post).toHaveBeenCalledWith('v1/program/changes/proposals', {
      operations: [{ type: 'MOVE_SESSION', sessionId: 12, date: '2027-03-01', startTime: '17:00', endTime: '17:45' }], note: 'Εκδρομή', respondBy: null,
    })
  })

  it('lets a teacher propose canceling their own lesson, without the preview', async () => {
    vi.setSystemTime(new Date('2027-02-20T10:00:00'))
    signIn('STAFF', ['program_own_view', 'program_change_proposals_edit', 'program_change_responses_edit'])
    answer({ 'v1/program/calendar': calendar })
    vi.mocked(api.post).mockResolvedValue({ data: proposal([]) })
    const { user } = await renderPage(<ProgramCalendar />, { path: '/admin/program?week=2027-03-01' })
    await user.click(await screen.findByRole('button', { name: /Μαθηματικά — Α1/ }))
    await user.click(within(await screen.findByRole('dialog')).getByRole('button', { name: 'Πρόταση αλλαγής' }))
    const dialog = await screen.findByRole('dialog', { name: /Πρόταση αλλαγής/ })
    expect(within(dialog).queryByRole('combobox', { name: /Αίθουσα/ })).not.toBeInTheDocument()
    await user.click(within(dialog).getByRole('button', { name: 'Ακύρωση μαθήματος' }))
    await user.type(within(dialog).getByRole('textbox', { name: /Γιατί ακυρώνεται/ }), 'Σεμινάριο')
    await user.type(within(dialog).getByRole('textbox', { name: /Γιατί προτείνεται/ }), 'Σεμινάριο')
    await user.click(within(dialog).getByRole('button', { name: 'Αποστολή πρότασης' }))
    await waitFor(() => expect(api.post).toHaveBeenCalledWith('v1/program/changes/proposals', {
      operations: [{ type: 'CANCEL_SESSION', sessionId: 12, reason: 'Σεμινάριο' }], note: 'Σεμινάριο', respondBy: null,
    }))
    expect(api.post).not.toHaveBeenCalledWith('v1/program/changes/preview', expect.anything())
    vi.useRealTimers()
  })

  it("lets a guardian accept for their child, seeing the others as counts", async () => {
    signIn('GUARDIAN', ['program_own_view', 'program_change_responses_edit'])
    const waiting = proposal([response(1, 'TEACHER', 4, 'Καθηγητής', 'ACCEPTED'), response(2, 'STUDENT', 70, 'Παιδί', 'PENDING', true)],
      { availableActions: ['respond'] })
    answer({ 'v1/program/changes/awaiting-me': [waiting], 'v1/program/changes/answered-by-me': [] })
    vi.mocked(api.put).mockResolvedValue({ data: waiting })
    const { user } = await renderPage(<Proposals area="guardian" />, { path: '/guardian/program-proposals' })
    const card = await screen.findByRole('listitem', { name: 'Πρόταση 50' })
    expect(within(card).getByText(/Απάντηση έως 25\/02\/2027/)).toBeInTheDocument()
    expect(within(card).getByText('Μαθητές: 0 αποδέχτηκαν, 0 αρνήθηκαν, 3 χωρίς απάντηση')).toBeInTheDocument()
    await user.type(within(card).getByRole('textbox', { name: 'Σχόλιο' }), 'Εντάξει')
    await user.click(within(card).getByRole('button', { name: 'Αποδοχή' }))
    await waitFor(() => expect(api.put).toHaveBeenCalledWith('v1/program/changes/50/responses/mine', { answer: 'ACCEPTED', comment: 'Εντάξει', studentId: 70 }))
    expect(successToast).toHaveBeenCalledWith('Αποδεχτήκατε την αλλαγή')
  })

  it('lists an answered open proposal so a guardian can change the answer', async () => {
    signIn('GUARDIAN', ['program_own_view', 'program_change_responses_edit'])
    const answered = proposal([response(1, 'TEACHER', 4, 'Καθηγητής', 'ACCEPTED'), response(2, 'STUDENT', 70, 'Παιδί', 'DECLINED', true)],
      { availableActions: ['respond'], studentCounts: { accepted: 0, declined: 1, pending: 2 } })
    answer({ 'v1/program/changes/awaiting-me': [], 'v1/program/changes/answered-by-me': [answered] })
    vi.mocked(api.put).mockResolvedValue({ data: answered })
    const { user } = await renderPage(<Proposals area="guardian" />, { path: '/guardian/program-proposals' })
    const section = await screen.findByRole('region', { name: 'Απαντημένες, ακόμη ανοιχτές' })
    const card = within(section).getByRole('listitem', { name: 'Πρόταση 50' })
    await user.click(within(card).getByRole('button', { name: 'Αποδοχή' }))
    await waitFor(() => expect(api.put).toHaveBeenCalledWith('v1/program/changes/50/responses/mine', { answer: 'ACCEPTED', comment: null, studentId: 70 }))
  })

  it('lets the secretariat record an answer and finalize with a reason when a student declined', async () => {
    signIn('STAFF', ['program_view', 'program_changes_view', 'program_changes_edit'])
    const open = proposal([response(1, 'TEACHER', 4, 'Καθηγητής', 'ACCEPTED'), response(2, 'STUDENT', 70, 'Παιδί', 'DECLINED'), response(3, 'STUDENT', 71, 'Άλλο παιδί', 'PENDING')],
      { stage: 'READY', studentCounts: { accepted: 0, declined: 1, pending: 1 }, availableActions: ['amend', 'withdraw', 'finalize', 'recordResponse'] })
    answer({ 'v1/program/changes': [open] })
    vi.mocked(api.put).mockResolvedValue({ data: open })
    vi.mocked(api.post).mockResolvedValue({ data: { ...open, status: 'APPLIED' } })
    const { user } = await renderPage(<Proposals />, { path: '/admin/program-proposals' })
    const card = await screen.findByRole('listitem', { name: 'Πρόταση 50' })
    expect(within(card).getByText('Έτοιμη για οριστικοποίηση')).toBeInTheDocument()
    expect(api.get).toHaveBeenCalledWith('v1/program/changes', { params: { status: 'OPEN' } })

    const row = within(card).getByRole('row', { name: /Άλλο παιδί/ })
    await user.click(within(row).getByRole('button', { name: 'Καταχώριση απάντησης' }))
    const record = await screen.findByRole('dialog', { name: 'Απάντηση: Άλλο παιδί' })
    await user.click(within(record).getByRole('button', { name: 'Αποθήκευση' }))
    await waitFor(() => expect(api.put).toHaveBeenCalledWith('v1/program/changes/50/responses/3', { answer: 'ACCEPTED', channel: 'PHONE', comment: null }))

    await user.click(within(card).getByRole('button', { name: 'Οριστικοποίηση' }))
    const finalize = await screen.findByRole('dialog', { name: 'Οριστικοποίηση πρότασης 50' })
    const apply = within(finalize).getByRole('button', { name: 'Εφαρμογή αλλαγής' })
    expect(apply).toBeDisabled()
    await user.type(within(finalize).getByRole('textbox', { name: /αν και δεν αποδέχτηκαν/ }), 'Μόνο ένας μαθητής')
    await user.click(apply)
    await waitFor(() => expect(api.post).toHaveBeenCalledWith('v1/program/changes/50/finalize', {
      reason: 'Μόνο ένας μαθητής', overrideReason: null, notifyPeople: true, sendNow: false,
    }))
    expect(successToast).toHaveBeenCalledWith('Η αλλαγή εφαρμόστηκε')
  })
})
