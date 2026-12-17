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
  refs: { sessionId: 12, slotId: 1, groupId: 5, lessonId: 3, teacherId: 4, roomId: null }, availableActions: ['open', 'move', 'resize', 'cancel'],
  version: 0, published: true,
}
const calendar = {
  timeZone: 'Europe/Athens', range: { from: '2027-03-01', to: '2027-03-07' }, grid: { minutes: 5, dayStart: '15:00', dayEnd: '21:00' },
  resources: [{ id: 'group:5', type: 'GROUP', title: 'Α1', colorKey: 'group:5' }, { id: 'teacher:4', type: 'TEACHER', title: 'Καθηγητής', colorKey: 'teacher:4' }],
  items: [lesson], background: [],
}
const published = {
  schoolYear: ref(1, '2026-2027'), status: 'PUBLISHED', publishedAt: '2026-12-17T10:00:00', publishedBy: ref(2, 'Admin'),
  slotsWithHardConflicts: 0, slotsWithSoftConflicts: 0, collectingUntil: null,
}
const enrollment = (id: number, title: string) => ({ id: 100 + id, student: ref(id, title), group: ref(5, 'Α1'), kind: 'CLASS', schoolYear: ref(1, '2026-2027'), enrolledOn: '2026-09-01', leftOn: null })
const step = (after: string) => ({ position: 1, type: 'MOVE_SESSION', sessionId: 12, label: 'Μαθηματικά — Α1', before: 'Δευ 01/03 16:00–16:45', after })

const answer = (answers: Record<string, unknown>) => vi.mocked(api.get).mockImplementation(path =>
  path in answers ? Promise.resolve({ data: answers[path] }) : Promise.reject(new Error(`Unexpected GET ${path}`)))

beforeEach(() => {
  vi.resetAllMocks()
  session.setState({ profile: { id: 1, userType: 'STAFF', students: [], school: { id: 9, title: 'Κέντρο' },
    authorities: ['program_view', 'program_changes_view', 'program_changes_edit', 'students_view'].map(authority => ({ authority })) } } as never)
})

describe('a lesson in the program', () => {
  it("clears a teacher's free meeting slot out of a moved lesson's way", async () => {
    answer({ 'v1/program/calendar': calendar, 'v1/program/publication': published, 'v1/program/rooms': [], 'v1/groups': [], 'v1/teachers': [ref(4, 'Καθηγητής')] })
    vi.mocked(api.post).mockImplementation((path, body) => {
      if (path !== 'v1/program/changes/preview') return Promise.resolve({ data: { id: 9 } })
      const clearing = (body as { operations: { type: string }[] }).operations.some(operation => operation.type === 'REMOVE_MEETING_SLOT')
      return Promise.resolve({ data: {
        operations: clearing ? [step('Δευ 01/03 18:00–18:45'), { position: 2, type: 'REMOVE_MEETING_SLOT', sessionId: null, label: 'Συνάντηση γονέων', before: 'ελεύθερη', after: 'αφαιρέθηκε' }]
          : [step('Δευ 01/03 18:00–18:45')],
        violations: clearing ? [] : [{ code: 'TEACHER_MEETING', severity: 'SOFT', message: 'Ο καθηγητής έχει συνάντηση', slotIds: [], sessionIds: [12], studentIds: [], meetingIds: [8] }],
        overrideReasonRequired: false, recipients: [], availableActions: ['applyDirect'],
      } })
    })
    const { user } = await renderPage(<ProgramCalendar />, { path: '/admin/program?week=2027-03-01' })
    await user.click(await screen.findByRole('button', { name: /Μαθηματικά — Α1/ }))
    await user.click(within(await screen.findByRole('dialog')).getByRole('button', { name: 'Αλλαγή' }))
    const dialog = await screen.findByRole('dialog', { name: /Αλλαγή μαθήματος/ })
    const start = within(dialog).getByLabelText('Έναρξη')
    await user.clear(start)
    await user.type(start, '18:00')
    const meetings = await within(dialog).findByRole('group', { name: 'Συναντήσεις που εμποδίζουν' })
    await user.click(within(meetings).getByRole('checkbox', { name: /Αφαίρεση της ελεύθερης ώρας συναντήσεων/ }))
    expect(await within(dialog).findByText(/αφαιρέθηκε/)).toBeInTheDocument()
    // Still offered, ticked, once the check no longer reports it.
    expect(within(meetings).getByRole('checkbox')).toBeChecked()
    await user.click(within(dialog).getByRole('button', { name: 'Εφαρμογή αλλαγής' }))
    await waitFor(() => expect(api.post).toHaveBeenCalledWith('v1/program/changes', expect.objectContaining({
      operations: [expect.objectContaining({ type: 'MOVE_SESSION', startTime: '18:00' }), { type: 'REMOVE_MEETING_SLOT', meetingId: 8 }],
    }), expect.anything()))
  })

  it('changes which students attend one lesson', async () => {
    answer({
      'v1/program/calendar': calendar, 'v1/program/publication': published, 'v1/program/rooms': [], 'v1/groups': [], 'v1/teachers': [ref(4, 'Καθηγητής')],
      'v1/groups/5/students': [enrollment(70, 'Ιωάννου Νίκος'), enrollment(71, 'Νικολάου Ελένη')],
      'v1/program/sessions': [{ id: 12, addedStudentIds: [], removedStudentIds: [] }],
      'v1/students': { content: [{ id: 70, firstName: 'Νίκος', lastName: 'Ιωάννου' }, { id: 71, firstName: 'Ελένη', lastName: 'Νικολάου' }, { id: 80, firstName: 'Κατερίνα', lastName: 'Αλεξίου' }] },
    })
    vi.mocked(api.post).mockImplementation(path => Promise.resolve({ data: path === 'v1/program/changes/preview' ? {
      operations: [{ position: 1, type: 'CHANGE_PARTICIPANTS', sessionId: 12, label: 'Μαθηματικά — Α1', before: 'Δευ 16:00', after: 'Δευ 16:00, επιπλέον: Κατερίνα Αλεξίου, χωρίς: Νίκος Ιωάννου' }],
      violations: [], overrideReasonRequired: false, recipients: [], availableActions: ['applyDirect'],
    } : { id: 9 } }))
    const { user } = await renderPage(<ProgramCalendar />, { path: '/admin/program?week=2027-03-01' })
    await user.click(await screen.findByRole('button', { name: /Μαθηματικά — Α1/ }))
    await user.click(within(await screen.findByRole('dialog')).getByRole('button', { name: 'Μαθητές' }))
    const dialog = await screen.findByRole('dialog', { name: /Μαθητές του μαθήματος/ })
    const members = await within(dialog).findByRole('group', { name: 'Μαθητές του τμήματος' })
    await user.click(within(members).getByRole('checkbox', { name: 'Ιωάννου Νίκος' }))
    await user.click(within(dialog).getByRole('combobox', { name: 'Προσθήκη μαθητή από άλλο τμήμα' }))
    const options = within(await screen.findByRole('listbox')).getAllByRole('option')
    // Only students outside the class are offered.
    expect(options.map(option => option.textContent)).toEqual(['Αλεξίου Κατερίνα'])
    await user.click(options[0])
    expect(await within(dialog).findByText(/χωρίς: Νίκος Ιωάννου/)).toBeInTheDocument()
    await user.click(within(dialog).getByRole('button', { name: 'Εφαρμογή αλλαγής' }))
    await waitFor(() => expect(successToast).toHaveBeenCalledWith('Οι μαθητές του μαθήματος άλλαξαν'))
    expect(api.post).toHaveBeenCalledWith('v1/program/changes', expect.objectContaining({
      operations: [{ type: 'CHANGE_PARTICIPANTS', sessionId: 12, addStudentIds: [80], removeStudentIds: [70] }],
    }), expect.anything())
  })

  it('amends an open proposal: a new time, reason and deadline', async () => {
    const open = {
      id: 50, schoolYear: ref(1, '2026-2027'), mode: 'RESPONSES', status: 'OPEN', note: 'Εκδρομή', overrideReason: null,
      operations: [step('Τρι 02/03 17:00–17:45')], notified: 0, createdBy: ref(2, 'Γραμματεία'), createdAt: '2027-02-20T10:00:00',
      revertsId: null, revertedById: null, revertible: false, violations: [], respondBy: '2027-02-25', revision: 1, stage: 'WAITING',
      finalizeReason: null, closedBy: null, closedAt: null, responses: [], studentCounts: null, availableActions: ['amend', 'withdraw'],
      proposedSteps: [{ type: 'MOVE_SESSION', sessionId: 12, date: '2027-03-02', startTime: '17:00', endTime: '17:45' }],
    }
    answer({ 'v1/program/changes': [open] })
    vi.mocked(api.put).mockResolvedValue({ data: { ...open, revision: 2 } })
    const { user } = await renderPage(<Proposals />, { path: '/admin/program-proposals' })
    const card = await screen.findByRole('listitem', { name: 'Πρόταση 50' })
    await user.click(within(card).getByRole('button', { name: 'Τροποποίηση' }))
    const dialog = await screen.findByRole('dialog', { name: /Τροποποίηση πρότασης/ })
    expect(within(dialog).getByText(/Τρι 02\/03 17:00–17:45/)).toBeInTheDocument()
    const start = within(dialog).getByLabelText('Έναρξη')
    await user.clear(start)
    await user.type(start, '18:00')
    // The length is kept.
    expect(within(dialog).getByLabelText('Λήξη')).toHaveValue('18:45')
    const note = within(dialog).getByRole('textbox', { name: /Γιατί προτείνεται/ })
    await user.clear(note)
    await user.type(note, 'Εκδρομή (νέα ώρα)')
    await user.click(within(dialog).getByRole('button', { name: 'Αποστολή τροποποιημένης πρότασης' }))
    await waitFor(() => expect(successToast).toHaveBeenCalledWith('Η πρόταση τροποποιήθηκε· ρωτούνται ξανά όλοι'))
    expect(api.put).toHaveBeenCalledWith('v1/program/changes/50/proposal', {
      operations: [{ type: 'MOVE_SESSION', sessionId: 12, date: '2027-03-02', startTime: '18:00', endTime: '18:45' }], note: 'Εκδρομή (νέα ώρα)', respondBy: '2027-02-25',
    })
  })
})
