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

  it('shows the numbered hours on the days that have them, and the hours a lesson takes', async () => {
    const hours = [{ number: 1, startTime: '15:15', endTime: '16:00' }, { number: 2, startTime: '16:05', endTime: '16:50' },
      { number: 3, startTime: '17:00', endTime: '17:45' }]
    const afternoon = { id: 2, name: 'Απογευματινό', defaultDays: ['MONDAY', 'TUESDAY', 'WEDNESDAY', 'THURSDAY', 'FRIDAY'], sortOrder: 0,
      enabled: true, version: 0, timings: [{ id: 5, validFrom: '2026-10-05', validTo: null, note: null, hours }] }
    const items = [{ ...item(1, '16:05', '17:45', 'Μαθηματικά — Α1'), hourSetId: 2, firstHour: 2, lastHour: 3 },
      { ...item(2, '15:15', '16:00', 'Φυσική — Α2'), hourSetId: 2, firstHour: 1, lastHour: 1 }]
    vi.mocked(api.get).mockImplementation(path => Promise.resolve({ data: path === 'v1/program/calendar'
      ? { ...calendar, grid: { ...calendar.grid, hourSets: [afternoon] }, items, background: [] }
      : path === 'v1/program/publication' ? publication : [] }))
    const { container } = await renderPage(<ProgramCalendar />, { path: '/admin/program?week=2026-12-17' })
    expect(await screen.findByRole('button', { name: /^16:05–17:45 · 2η–3η ώρα · Μαθηματικά — Α1/ })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /^15:15–16:00 · 1η ώρα · Φυσική — Α2/ })).toBeInTheDocument()
    const gutter = container.querySelector('.mv-calendar__hours') as HTMLElement
    // Every day has the same hours, so the gutter names them, with their times for screen readers too.
    expect(within(gutter).getByTitle('3η ώρα 17:00–17:45')).toHaveTextContent('3η 17:00–17:45')
    // Monday to Friday have the hours; Saturday keeps free time.
    const days = [...container.querySelectorAll('.mv-calendar__day')]
    expect(days.map(day => day.querySelectorAll('.mv-calendar__hour').length)).toEqual([3, 3, 3, 3, 3, 0])
    expect(days[0].querySelector('.mv-calendar__hour-name')).toBeNull()
  })

  it('names the hours on each day when days have different ones, and ignores a set not in force', async () => {
    const timing = (id: number, validFrom: string, validTo: string | null, startTime: string, endTime: string) =>
      ({ id, validFrom, validTo, note: null, hours: [{ number: 1, startTime, endTime }] })
    // Monday to Wednesday at 15:15, from Thursday at 14:00 (before the day starts), Saturday's set not in force.
    const afternoon = { id: 2, name: 'Απογευματινό', defaultDays: ['MONDAY', 'TUESDAY', 'WEDNESDAY', 'THURSDAY', 'FRIDAY'], sortOrder: 0,
      enabled: true, version: 0, timings: [timing(5, '2026-10-05', '2026-12-16', '15:15', '16:00'), timing(6, '2026-12-17', null, '14:00', '14:45')] }
    const morning = { id: 3, name: 'Πρωινό', defaultDays: ['SATURDAY'], sortOrder: 1, enabled: false, version: 0,
      timings: [timing(7, '2026-10-05', null, '16:00', '16:45')] }
    vi.mocked(api.get).mockImplementation(path => Promise.resolve({ data: path === 'v1/program/calendar'
      ? { ...calendar, grid: { ...calendar.grid, hourSets: [afternoon, morning] }, background: [] }
      : path === 'v1/program/publication' ? publication : [] }))
    const { container } = await renderPage(<ProgramCalendar />, { path: '/admin/program?week=2026-12-17' })
    await screen.findByRole('button', { name: /^16:00–16:45 · Μαθηματικά — Α1/ })
    const gutter = container.querySelector('.mv-calendar__hours') as HTMLElement
    expect(gutter.querySelector('.mv-calendar__band')).toBeNull()
    // The grid starts at the earliest hour.
    expect(gutter.querySelector('span')).toHaveTextContent('14:00')
    const days = [...container.querySelectorAll('.mv-calendar__day')] as HTMLElement[]
    expect(days.map(day => day.querySelectorAll('.mv-calendar__hour').length)).toEqual([1, 1, 1, 1, 1, 0])
    expect(within(days[0]).getByTitle('1η ώρα 15:15–16:00')).toHaveTextContent('1η 15:15–16:00')
    expect(within(days[3]).getByTitle('1η ώρα 14:00–14:45')).toHaveTextContent('1η 14:00–14:45')
  })

  it('adds a weekly lesson on numbered hours: a click falls on an hour, a double by default, free time one click away', async () => {
    const hours = [{ number: 1, startTime: '15:15', endTime: '16:00' }, { number: 2, startTime: '16:05', endTime: '16:50' },
      { number: 3, startTime: '17:00', endTime: '17:45' }]
    const afternoon = { id: 2, name: 'Απογευματινό', defaultDays: ['MONDAY', 'TUESDAY', 'WEDNESDAY', 'THURSDAY', 'FRIDAY'], sortOrder: 0,
      enabled: true, version: 0, timings: [{ id: 5, validFrom: '2026-10-05', validTo: null, note: null, hours }] }
    const answers: Record<string, unknown> = {
      'v1/program/calendar': { ...calendar, grid: { ...calendar.grid, hourSets: [afternoon] }, items: [], background: [] },
      'v1/program/publication': publication, 'v1/program/rooms': [], 'v1/program/hour-sets': [afternoon],
      'v1/groups': [group(5, 'Α1', [[3, 'Μαθηματικά']])], 'v1/teachers': [],
    }
    vi.mocked(api.get).mockImplementation(path => Promise.resolve({ data: answers[path] ?? [] }))
    vi.mocked(api.post).mockResolvedValue({ data: [] })
    const { user, container } = await renderPage(<ProgramCalendar />, { path: '/admin/program?week=2026-12-17' })
    await screen.findAllByTitle('1η ώρα 15:15–16:00')
    await user.click(container.querySelector('.mv-calendar__day') as HTMLElement)
    const dialog = await screen.findByRole('dialog', { name: 'Νέο μάθημα' })
    await user.click(within(dialog).getByRole('combobox', { name: /Τμήμα/ }))
    await user.click(screen.getByRole('option', { name: 'Α1' }))
    await user.click(within(dialog).getByRole('combobox', { name: /Μάθημα/ }))
    await user.click(screen.getByRole('option', { name: 'Μαθηματικά' }))
    expect(within(dialog).getByRole('button', { name: 'Με ώρες' })).toHaveAttribute('aria-pressed', 'true')
    expect(within(dialog).getByRole('combobox', { name: /Από ώρα/ })).toHaveTextContent('1η (15:15–16:00)')
    expect(within(dialog).getByRole('combobox', { name: /Έως ώρα/ })).toHaveTextContent('2η (16:05–16:50)')
    await waitFor(() => expect(api.post).toHaveBeenCalledWith('v1/program/slots/check',
      expect.objectContaining({ groupId: 5, lessonId: 3, dayOfWeek: 'MONDAY', firstHour: 1, lastHour: 2 }), { params: {} }))

    // Free time keeps the hours' times; back on hours, the times pick their hours again.
    await user.click(within(dialog).getByRole('button', { name: 'Ελεύθερη ώρα' }))
    expect(within(dialog).getByLabelText(/Έναρξη/)).toHaveValue('15:15')
    expect(within(dialog).getByLabelText(/Λήξη/)).toHaveValue('16:50')
    await user.click(within(dialog).getByRole('button', { name: 'Με ώρες' }))
    expect(within(dialog).getByRole('combobox', { name: /Έως ώρα/ })).toHaveTextContent('2η (16:05–16:50)')

    await user.click(within(dialog).getByRole('button', { name: 'Αποθήκευση' }))
    await waitFor(() => expect(api.post).toHaveBeenCalledWith('v1/program/slots', expect.objectContaining({ firstHour: 1, lastHour: 2 })))
    expect(vi.mocked(api.post).mock.calls.find(([path]) => path === 'v1/program/slots')?.[1]).not.toHaveProperty('startTime')
  })
})
