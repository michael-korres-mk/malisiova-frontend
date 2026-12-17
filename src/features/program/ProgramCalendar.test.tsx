import { beforeEach, describe, expect, it, vi } from 'vitest'
import { screen, waitFor, within } from '@testing-library/react'
import api from '@/lib/api'
import { session } from '@/lib/session'
import { successToast } from '@/lib/toast'
import { renderPage } from '@/test/render'
import { group } from '@/test/fixtures'
import ProgramCalendar from './ProgramCalendar'

vi.mock('@/lib/api', async importOriginal => ({
  ...(await importOriginal<object>()),
  default: { get: vi.fn(), post: vi.fn(), put: vi.fn(), delete: vi.fn() },
}))
vi.mock('@/lib/toast', () => ({ successToast: vi.fn(), errorToast: vi.fn(), toastApiError: vi.fn() }))

const ref = (id: number, title: string) => ({ id, title, enabled: true })
const item = (id: number, startTime: string, endTime: string, title: string, badges: object[] = []) => ({
  id: `slot:${id}:2026-12-17`, type: 'SLOT_OCCURRENCE', date: '2026-12-17', startTime, endTime, title,
  resourceIds: ['group:5', 'teacher:4'], state: 'DRAFT', colorKey: `lesson:${id}`, badges,
  refs: { sessionId: null, slotId: id, groupId: 5, lessonId: 3, teacherId: 4, roomId: null }, availableActions: ['open'], version: 0, published: false,
})
const calendar = {
  timeZone: 'Europe/Athens', range: { from: '2026-12-14', to: '2026-12-20' }, grid: { minutes: 5, dayStart: '15:00', dayEnd: '21:00' },
  resources: [{ id: 'group:5', type: 'GROUP', title: 'Α1', colorKey: 'group:5' }, { id: 'teacher:4', type: 'TEACHER', title: 'Καθηγητής', colorKey: 'teacher:4' }],
  items: [
    item(1, '16:00', '16:45', 'Μαθηματικά — Α1', [{ code: 'TEACHER_CLASH', severity: 'HARD' }]),
    item(2, '16:30', '17:15', 'Φυσική — Α2', [{ code: 'TEACHER_CLASH', severity: 'HARD' }]),
  ],
  background: [{ date: '2026-12-18', startTime: null, endTime: null, kind: 'CLOSED', title: 'Αργία', severity: 'HARD', resourceIds: [] }],
}
const publication = { schoolYear: ref(1, '2026-2027'), status: 'DRAFT', publishedAt: null, publishedBy: null,
  slotsWithHardConflicts: 2, slotsWithSoftConflicts: 0, collectingUntil: null }

beforeEach(() => {
  vi.resetAllMocks()
  session.setState({ profile: { id: 1, userType: 'STAFF', students: [], school: { id: 9, title: 'Κέντρο' },
    authorities: [{ authority: 'program_view' }, { authority: 'program_edit' }] } } as never)
  const answers: Record<string, unknown> = {
    'v1/program/calendar': calendar, 'v1/program/publication': publication, 'v1/program/rooms': [ref(7, 'Αίθουσα 1')],
    'v1/groups': [group(5, 'Α1', [[3, 'Μαθηματικά']])], 'v1/teachers': [ref(4, 'Καθηγητής')],
  }
  vi.mocked(api.get).mockImplementation(path =>
    path in answers ? Promise.resolve({ data: answers[path] }) : Promise.reject(new Error(`Unexpected GET ${path}`)))
})

describe('program calendar', () => {
  it('shows the draft week with conflicts, side by side, and closed days', async () => {
    await renderPage(<ProgramCalendar />, { path: '/admin/program?week=2026-12-17' })
    const maths = await screen.findByRole('button', { name: /16:00–16:45 · Μαθηματικά — Α1 · Καθηγητής/ })
    expect(within(maths).getByTitle('Ο καθηγητής έχει άλλο μάθημα')).toBeInTheDocument()
    expect(maths.style.width).toBe('calc(50% - 4px)')
    expect(screen.getByText('Αργία')).toBeInTheDocument()
    expect(screen.getByText('Πρόχειρο')).toBeInTheDocument()
    expect(screen.getByText('Μαθήματα με συγκρούσεις: 2')).toBeInTheDocument()
    expect(api.get).toHaveBeenCalledWith('v1/program/calendar', { params: { from: '2026-12-14', to: '2026-12-20', perspective: 'CENTER' } })
  })

  it('adds a lesson, checking it as it is filled in', async () => {
    vi.mocked(api.post).mockImplementation(path => Promise.resolve({
      data: path === 'v1/program/slots/check' ? [{ code: 'OUTSIDE_DAY_HOURS', severity: 'SOFT', message: 'Εκτός ωραρίου του κέντρου', slotIds: [], sessionIds: [], studentIds: [], meetingIds: [] }] : { id: 9 },
    }))
    const { user, container } = await renderPage(<ProgramCalendar />, { path: '/admin/program?week=2026-12-17' })
    await screen.findByRole('button', { name: /Μαθηματικά — Α1/ })
    const monday = container.querySelector('.mv-calendar__day') as HTMLElement
    await user.click(monday)
    const dialog = await screen.findByRole('dialog', { name: 'Νέο μάθημα' })
    await user.click(within(dialog).getByRole('combobox', { name: /Τμήμα/ }))
    await user.click(screen.getByRole('option', { name: 'Α1' }))
    await user.click(within(dialog).getByRole('combobox', { name: /Μάθημα/ }))
    await user.click(screen.getByRole('option', { name: 'Μαθηματικά' }))
    expect(await within(dialog).findByText(/Εκτός ωραρίου του κέντρου/)).toBeInTheDocument()
    expect(api.post).toHaveBeenCalledWith('v1/program/slots/check', expect.objectContaining({ groupId: 5, lessonId: 3, dayOfWeek: 'MONDAY', startTime: '15:00' }), { params: {} })

    await user.click(within(dialog).getByRole('button', { name: 'Αποθήκευση' }))
    await waitFor(() => expect(successToast).toHaveBeenCalledWith('Το μάθημα αποθηκεύτηκε'))
    expect(api.post).toHaveBeenCalledWith('v1/program/slots', expect.objectContaining({ groupId: 5, lessonId: 3, teacherId: null, endTime: null }))
  })

  it('publishes with a reason when there are conflicts', async () => {
    vi.mocked(api.post).mockResolvedValue({ data: { ...publication, status: 'PUBLISHED' } })
    const { user } = await renderPage(<ProgramCalendar />, { path: '/admin/program?week=2026-12-17' })
    await user.click(await screen.findByRole('button', { name: 'Δημοσίευση' }))
    const dialog = await screen.findByRole('dialog', { name: 'Δημοσίευση προγράμματος' })
    const publish = within(dialog).getByRole('button', { name: 'Δημοσίευση' })
    expect(publish).toBeDisabled()
    await user.type(within(dialog).getByRole('textbox', { name: /Γιατί δημοσιεύεται/ }), 'Θα λυθεί την επόμενη εβδομάδα')
    await user.click(publish)
    await waitFor(() => expect(api.post).toHaveBeenCalledWith('v1/program/publish', { schoolYearId: 1, overrideReason: 'Θα λυθεί την επόμενη εβδομάδα' }))
    expect(successToast).toHaveBeenCalledWith('Το πρόγραμμα δημοσιεύτηκε')
  })
})
