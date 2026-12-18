import { beforeEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, screen, waitFor, within } from '@testing-library/react'
import { AxiosError, AxiosHeaders } from 'axios'
import api from '@/lib/api'
import { session } from '@/lib/session'
import { successToast } from '@/lib/toast'
import { renderPage } from '@/test/render'
import ProgramSetup from './ProgramSetup'

vi.mock('@/lib/api', async importOriginal => ({
  ...(await importOriginal<object>()),
  default: { get: vi.fn(), post: vi.fn(), put: vi.fn(), delete: vi.fn() },
}))
vi.mock('@/lib/toast', () => ({ successToast: vi.fn(), errorToast: vi.fn(), toastApiError: vi.fn() }))

const hour = (number: number, startTime: string, endTime: string, warnings: string[] = []) => ({ number, startTime, endTime, warnings })
const afternoon = {
  id: 2, name: 'Απογευματινό', defaultDays: ['MONDAY', 'TUESDAY', 'WEDNESDAY', 'THURSDAY', 'FRIDAY'], sortOrder: 0, enabled: true, version: 3,
  timings: [{ id: 5, validFrom: '2026-10-05', validTo: null, note: 'από 5/10', hours: [hour(1, '15:15', '16:00'), hour(2, '16:05', '16:50'),
    hour(3, '17:00', '17:45'), hour(4, '17:45', '18:35', ['NO_BREAK', 'UNUSUAL_LENGTH'])] }],
}
const settings = { lessonMinutes: 45, breakMinutes: 15, dayStart: '15:00', dayEnd: '21:00', gridMinutes: 5, timeZone: 'Europe/Athens' }
const answers: Record<string, unknown> = {
  'v1/school-years': [{ id: 1, title: '2026-2027', startDate: '2026-09-01', endDate: '2027-08-31', current: true, enabled: true },
    { id: 2, title: '2027-2028', startDate: '2027-09-01', endDate: '2028-08-31', current: false, enabled: true }],
  'v1/school-years/current': { id: 1, title: '2026-2027', startDate: '2026-09-01', endDate: '2027-08-31', current: true, enabled: true },
  'v1/program/settings': settings,
  'v1/program/rooms': [{ id: 1, title: 'Αίθουσα 1', capacity: 10, enabled: true }],
  'v1/program/hour-sets': [afternoon],
  'v1/program/closures': [{ id: 3, title: 'Απολύμανση', fromDate: '2027-02-01', toDate: '2027-02-01' }],
  'v1/program/national-holidays': [
    { id: 7, title: 'Χριστούγεννα', fromDate: '2026-12-24', toDate: '2027-01-07', kind: 'SCHOOL_BREAK', generated: true, enabled: true },
    { id: 8, title: 'Εκλογές', fromDate: '2027-05-30', toDate: '2027-05-30', kind: 'PUBLIC_HOLIDAY', generated: false, enabled: false },
  ],
}
const signIn = (authorities: string[]) => session.setState({ profile: {
  id: 1, userType: 'STAFF', students: [], school: { id: 9, title: 'Κέντρο' }, authorities: authorities.map(authority => ({ authority })),
} } as never)
const refusal = (code: string, message: string) => new AxiosError('Conflict', '409', undefined, undefined, {
  status: 409, statusText: 'Conflict', headers: {}, config: { headers: new AxiosHeaders() }, data: { code, message },
})

const answer = (overrides: Record<string, unknown> = {}) => vi.mocked(api.get).mockImplementation(path => {
  const all = { ...answers, ...overrides }
  return path in all ? Promise.resolve({ data: all[path] }) : Promise.reject(new Error(`Unexpected GET ${path}`))
})

beforeEach(() => {
  vi.resetAllMocks()
  answer()
})

describe('program setup', () => {
  it('warns which weekly lessons new settings would no longer fit, then saves them', async () => {
    signIn(['program_view', 'program_edit'])
    vi.mocked(api.put).mockResolvedValue({ data: settings })
    vi.mocked(api.post).mockResolvedValue({ data: [
      { slotId: 4, label: 'Μαθηματικά — Α1', when: 'κάθε Δευτέρα 16:05–16:50', offGrid: true, outsideDay: false },
    ] })
    const { user } = await renderPage(<ProgramSetup />, { path: '/admin/program-setup' })
    const section = await screen.findByRole('region', { name: 'Ελεύθερες ώρες' })
    const save = within(section).getByRole('button', { name: 'Αποθήκευση' })
    expect(save).toBeDisabled()
    const length = within(section).getByRole('spinbutton', { name: 'Διάρκεια μαθήματος (λεπτά)' })
    await user.clear(length)
    await user.type(length, '60')
    await user.click(within(section).getByRole('combobox', { name: 'Βήμα χρόνου (λεπτά)' }))
    await user.click(await screen.findByRole('option', { name: '15' }))
    expect(await within(section).findByText('Μαθηματικά — Α1')).toBeInTheDocument()
    expect(within(section).getByText(/εκτός βήματος χρόνου/)).toBeInTheDocument()
    expect(api.post).toHaveBeenLastCalledWith('v1/program/settings/check',
      { lessonMinutes: 60, breakMinutes: 15, dayStart: '15:00', dayEnd: '21:00', gridMinutes: 15 })
    await user.click(save)
    await waitFor(() => expect(api.put).toHaveBeenCalledWith('v1/program/settings',
      { lessonMinutes: 60, breakMinutes: 15, dayStart: '15:00', dayEnd: '21:00', gridMinutes: 15 }))
    expect(successToast).toHaveBeenCalledWith('Οι ρυθμίσεις αποθηκεύτηκαν')
  })

  it('adds a room, and shows why one in use is not deleted', async () => {
    signIn(['program_view', 'program_edit'])
    vi.mocked(api.post).mockResolvedValue({ data: {} })
    vi.mocked(api.delete).mockRejectedValue(refusal('error.room_in_use', 'Η αίθουσα χρησιμοποιείται στο πρόγραμμα'))
    const { user } = await renderPage(<ProgramSetup />, { path: '/admin/program-setup' })
    const section = await screen.findByRole('region', { name: 'Αίθουσες' })
    await user.click(within(section).getByRole('button', { name: 'Νέα αίθουσα' }))
    let dialog = await screen.findByRole('dialog', { name: 'Νέα αίθουσα' })
    await user.type(within(dialog).getByRole('textbox', { name: /Τίτλος/ }), 'Εργαστήριο')
    await user.type(within(dialog).getByRole('spinbutton', { name: 'Χωρητικότητα' }), '6')
    await user.click(within(dialog).getByRole('button', { name: 'Αποθήκευση' }))
    await waitFor(() => expect(api.post).toHaveBeenCalledWith('v1/program/rooms', { title: 'Εργαστήριο', capacity: 6, enabled: true }))

    await user.click(within(section).getByRole('button', { name: 'Επεξεργασία: Αίθουσα 1' }))
    dialog = await screen.findByRole('dialog', { name: 'Αίθουσα Αίθουσα 1' })
    await user.click(within(dialog).getByRole('button', { name: 'Διαγραφή' }))
    await user.click(within(dialog).getByRole('button', { name: 'Οριστική διαγραφή' }))
    expect(await within(dialog).findByText(/χρησιμοποιείται στο πρόγραμμα/)).toBeInTheDocument()
    expect(api.delete).toHaveBeenCalledWith('v1/program/rooms/1')
  })

  it('adds a one-day closure', async () => {
    signIn(['program_view', 'program_edit'])
    vi.mocked(api.post).mockResolvedValue({ data: {} })
    const { user } = await renderPage(<ProgramSetup />, { path: '/admin/program-setup' })
    const section = await screen.findByRole('region', { name: 'Ημέρες που το φροντιστήριο είναι κλειστό' })
    expect(await within(section).findByText('01/02/2027')).toBeInTheDocument()
    await user.click(within(section).getByRole('button', { name: 'Νέο κλείσιμο' }))
    const dialog = await screen.findByRole('dialog', { name: 'Νέο κλείσιμο' })
    await user.type(within(dialog).getByRole('textbox', { name: /Τίτλος/ }), 'Βάψιμο')
    await user.type(within(dialog).getByLabelText(/Από/), '2027-03-10')
    await user.click(within(dialog).getByRole('button', { name: 'Αποθήκευση' }))
    await waitFor(() => expect(api.post).toHaveBeenCalledWith('v1/program/closures', { title: 'Βάψιμο', fromDate: '2027-03-10', toDate: '2027-03-10' }))
  })

  it('shows the national holidays read-only to the secretariat, editable to admin', async () => {
    signIn(['program_view'])
    const { unmount } = await renderPage(<ProgramSetup />, { path: '/admin/program-setup' })
    let section = await screen.findByRole('region', { name: 'Αργίες και σχολικές διακοπές' })
    expect(await within(section).findByText('24/12/2026 – 07/01/2027')).toBeInTheDocument()
    expect(within(section).getByText('Εκλογές (δεν ισχύει)')).toBeInTheDocument()
    expect(within(section).queryByRole('button')).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Νέα αίθουσα' })).not.toBeInTheDocument()
    unmount()

    signIn(['program_view', 'program_edit', 'national_holidays_edit'])
    vi.mocked(api.post).mockResolvedValue({ data: [] })
    const { user } = await renderPage(<ProgramSetup />, { path: '/admin/program-setup' })
    section = await screen.findByRole('region', { name: 'Αργίες και σχολικές διακοπές' })
    await user.click(within(section).getByRole('button', { name: 'Προσθήκη αργιών που λείπουν' }))
    await waitFor(() => expect(api.post).toHaveBeenCalledWith('v1/program/national-holidays/fill'))
    await user.click(within(section).getByRole('button', { name: 'Επεξεργασία: Χριστούγεννα' }))
    const dialog = await screen.findByRole('dialog', { name: 'Αργία: Χριστούγεννα' })
    // An automatic holiday is disabled, not deleted.
    expect(within(dialog).queryByRole('button', { name: 'Διαγραφή' })).not.toBeInTheDocument()
  })

  it('shows closed days and holidays of the school year picked', async () => {
    signIn(['program_view'])
    const { user } = await renderPage(<ProgramSetup />, { path: '/admin/program-setup' })
    await screen.findByText('Απολύμανση')
    expect(api.get).toHaveBeenCalledWith('v1/program/closures', { params: { schoolYear: 1 } })
    await user.click(screen.getByRole('combobox', { name: 'Σχολική χρονιά' }))
    await user.click(await screen.findByRole('option', { name: '2027-2028' }))
    await waitFor(() => expect(api.get).toHaveBeenCalledWith('v1/program/closures', { params: { schoolYear: 2 } }))
    expect(api.get).toHaveBeenCalledWith('v1/program/national-holidays', { params: { schoolYear: 2 } })
  })

  it('shows the numbered hours with the break before each and what looks like a slip, read-only to the secretariat', async () => {
    signIn(['program_view'])
    await renderPage(<ProgramSetup />, { path: '/admin/program-setup' })
    const section = await screen.findByRole('region', { name: 'Ώρες μαθημάτων' })
    const set = await within(section).findByRole('group', { name: 'Απογευματινό' })
    expect(within(set).getByText(/Ημέρες: Δευτέρα, Τρίτη, Τετάρτη, Πέμπτη, Παρασκευή · Ισχύει από 05\/10\/2026 · από 5\/10/)).toBeInTheDocument()
    const third = within(set).getByRole('row', { name: /^3η/ })
    expect(within(third).getByText('17:00')).toBeInTheDocument()
    expect(within(third).getByText('10′')).toBeInTheDocument()
    const fourth = within(set).getByRole('row', { name: /^4η/ })
    expect(within(fourth).getByText('0′')).toBeInTheDocument()
    expect(within(fourth).getByText('Χωρίς διάλειμμα πριν')).toBeInTheDocument()
    expect(within(fourth).getByText('Ασυνήθιστη διάρκεια')).toBeInTheDocument()
    expect(within(section).queryByRole('button')).not.toBeInTheDocument()
  })

  it('sets new hours from a later date, shows what moves and asks a reason for hard conflicts', async () => {
    signIn(['program_view', 'program_edit', 'program_changes_edit'])
    const impact = {
      validFrom: '2027-02-02', hasHard: true, proposalsAffected: [],
      years: [{ schoolYear: { id: 1, title: '2026-2027', enabled: true }, published: true, stepCount: 2, hasHard: true,
        operations: [
          { position: 1, type: 'RETIME_HOURS', label: 'Ώρες μαθημάτων: Απογευματινό', before: '1η 15:15–16:00', after: 'από 02/02/2027: 1η 15:20–16:05' },
          { position: 2, type: 'FOLLOW_HOURS', label: 'Μαθηματικά — Α1', before: 'κάθε Τρίτη 1η ώρα (15:15–16:00)', after: 'από 02/02/2027: κάθε Τρίτη 1η ώρα (15:20–16:05)' }],
        violations: [{ code: 'TEACHER_CLASH', severity: 'HARD', message: 'Ο καθηγητής έχει άλλο μάθημα' }] }],
    }
    vi.mocked(api.post).mockImplementation(path => Promise.resolve({ data: path.endsWith('/check') ? impact : { changes: [{ id: 9 }] } }))
    const { user } = await renderPage(<ProgramSetup />, { path: '/admin/program-setup' })
    const section = await screen.findByRole('region', { name: 'Ώρες μαθημάτων' })
    await user.click(await within(section).findByRole('button', { name: 'Νέες ώρες: Απογευματινό' }))
    const dialog = await screen.findByRole('dialog', { name: 'Νέες ώρες: Απογευματινό' })
    fireEvent.change(within(dialog).getByLabelText(/Ισχύει από/), { target: { value: '2027-02-02' } })
    fireEvent.change(within(dialog).getByLabelText('1η ώρα: έναρξη'), { target: { value: '15:20' } })
    expect(await within(dialog).findByText(/κάθε Τρίτη 1η ώρα \(15:20–16:05\)/, undefined, { timeout: 4000 })).toBeInTheDocument()
    expect(within(dialog).getByText(/Ακολουθεί τις ώρες/)).toBeInTheDocument()
    await waitFor(() => expect(api.post).toHaveBeenCalledWith('v1/program/hour-sets/2/timings/check', expect.objectContaining({ validFrom: '2027-02-02' })), { timeout: 4000 })
    const save = within(dialog).getByRole('button', { name: 'Αποθήκευση' })
    expect(save).toBeDisabled()
    await user.type(within(dialog).getByRole('textbox', { name: /Γιατί εφαρμόζεται/ }), 'Νέο ωράριο')
    await user.click(save)
    await waitFor(() => expect(api.post).toHaveBeenCalledWith('v1/program/hour-sets/2/timings', expect.objectContaining({
      validFrom: '2027-02-02', overrideReason: 'Νέο ωράριο', notifyPeople: true,
      hours: expect.arrayContaining([{ number: 1, startTime: '15:20', endTime: '16:00' }]),
    })))
  })

  it('creates the first hours from the free times', async () => {
    signIn(['program_view', 'program_edit'])
    answer({ 'v1/program/hour-sets': [] })
    vi.mocked(api.post).mockImplementation(path => Promise.resolve({ data: path === 'v1/program/hour-sets/generate-preview'
      ? { validFrom: '2026-12-18', note: null, hours: [hour(1, '15:00', '15:45'), hour(2, '15:55', '16:40')] } : {} }))
    const { user } = await renderPage(<ProgramSetup />, { path: '/admin/program-setup' })
    const section = await screen.findByRole('region', { name: 'Ώρες μαθημάτων' })
    expect(await within(section).findByText('Δεν έχουν οριστεί ώρες μαθημάτων.')).toBeInTheDocument()
    await user.click(within(section).getByRole('button', { name: 'Δημιουργία από τις ελεύθερες ώρες' }))
    const dialog = await screen.findByRole('dialog', { name: 'Νέο σύνολο ωρών' })
    expect(api.post).toHaveBeenCalledWith('v1/program/hour-sets/generate-preview')
    expect(within(dialog).getByLabelText('2η ώρα: έναρξη')).toHaveValue('15:55')
    expect(within(dialog).getByRole('row', { name: /^2η/ })).toHaveTextContent('10′')
    // A new hour follows the last one, with the same length and break.
    await user.click(within(dialog).getByRole('button', { name: 'Προσθήκη ώρας' }))
    expect(within(dialog).getByLabelText('3η ώρα: έναρξη')).toHaveValue('16:50')
    expect(within(dialog).getByLabelText('3η ώρα: λήξη')).toHaveValue('17:35')
    // Not after an hour without its times.
    fireEvent.change(within(dialog).getByLabelText('3η ώρα: λήξη'), { target: { value: '' } })
    await user.click(within(dialog).getByRole('button', { name: 'Προσθήκη ώρας' }))
    expect(within(dialog).queryByLabelText('4η ώρα: έναρξη')).not.toBeInTheDocument()
    fireEvent.change(within(dialog).getByLabelText('3η ώρα: λήξη'), { target: { value: '17:35' } })
    await user.type(within(dialog).getByRole('textbox', { name: /Όνομα/ }), 'Απογευματινό')
    await user.click(within(dialog).getByRole('checkbox', { name: 'Δευτέρα' }))
    await user.click(within(dialog).getByRole('checkbox', { name: 'Τρίτη' }))
    // From the start of the current school year.
    expect(within(dialog).getByLabelText(/Ισχύει από/)).toHaveValue('2026-09-01')
    await user.click(within(dialog).getByRole('button', { name: 'Αποθήκευση' }))
    await waitFor(() => expect(api.post).toHaveBeenCalledWith('v1/program/hour-sets', {
      name: 'Απογευματινό', defaultDays: ['MONDAY', 'TUESDAY'], enabled: true, firstTiming: { validFrom: '2026-09-01', note: null, hours: [
        { number: 1, startTime: '15:00', endTime: '15:45' }, { number: 2, startTime: '15:55', endTime: '16:40' },
        { number: 3, startTime: '16:50', endTime: '17:35' }] },
    }))
    expect(successToast).toHaveBeenCalledWith('Οι ώρες αποθηκεύτηκαν')
  })

  it('changes a set with the version read, and when it changed meanwhile opens it again from its current state', async () => {
    signIn(['program_view', 'program_edit'])
    vi.mocked(api.put).mockRejectedValueOnce(refusal('error.stale_version', 'Η εγγραφή άλλαξε στο μεταξύ. Ανανεώστε και δοκιμάστε ξανά.'))
      .mockResolvedValue({ data: {} })
    const { user } = await renderPage(<ProgramSetup />, { path: '/admin/program-setup' })
    const section = await screen.findByRole('region', { name: 'Ώρες μαθημάτων' })
    // A set exists, so the hours are not offered from the free times at the card.
    await within(section).findByRole('group', { name: 'Απογευματινό' })
    expect(within(section).queryByRole('button', { name: 'Δημιουργία από τις ελεύθερες ώρες' })).not.toBeInTheDocument()
    // Meanwhile someone else saved the set.
    answer({ 'v1/program/hour-sets': [{ ...afternoon, version: 4 }] })
    await user.click(await within(section).findByRole('button', { name: 'Επεξεργασία: Απογευματινό' }))
    let dialog = await screen.findByRole('dialog', { name: 'Ώρες: Απογευματινό' })
    const name = within(dialog).getByRole('textbox', { name: /Όνομα/ })
    await user.clear(name)
    await user.type(name, 'Απόγευμα')
    await user.click(within(dialog).getByRole('checkbox', { name: 'Παρασκευή' }))
    await user.click(within(dialog).getByRole('button', { name: 'Αποθήκευση' }))
    // The dialog closes and says why; the list is read again.
    expect(await within(section).findByText(/άλλαξε στο μεταξύ/)).toBeInTheDocument()
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
    expect(api.put).toHaveBeenCalledWith('v1/program/hour-sets/2', {
      name: 'Απόγευμα', defaultDays: ['MONDAY', 'TUESDAY', 'WEDNESDAY', 'THURSDAY'], sortOrder: 0, enabled: true, version: 3,
    })
    await waitFor(() => expect(vi.mocked(api.get).mock.calls.filter(([path]) => path === 'v1/program/hour-sets')).toHaveLength(2))
    // Opened again, it saves with the current version.
    await user.click(within(section).getByRole('button', { name: 'Επεξεργασία: Απογευματινό' }))
    dialog = await screen.findByRole('dialog', { name: 'Ώρες: Απογευματινό' })
    await user.click(within(dialog).getByRole('button', { name: 'Αποθήκευση' }))
    await waitFor(() => expect(api.put).toHaveBeenLastCalledWith('v1/program/hour-sets/2', {
      name: 'Απογευματινό', defaultDays: ['MONDAY', 'TUESDAY', 'WEDNESDAY', 'THURSDAY', 'FRIDAY'], sortOrder: 0, enabled: true, version: 4,
    }))
  })

  it('shows a set not in force with its next version, and puts a set out of force', async () => {
    signIn(['program_view', 'program_edit'])
    const morning = { id: 4, name: 'Πρωινό', defaultDays: ['SATURDAY'], sortOrder: 1, enabled: false, version: 1, timings: [
      { id: 8, validFrom: '2020-01-01', validTo: '2020-06-30', note: null, hours: [hour(1, '09:00', '09:45')] },
      { id: 9, validFrom: '2099-01-01', validTo: '2099-06-30', note: null, hours: [hour(1, '10:00', '10:45')] }] }
    answer({ 'v1/program/hour-sets': [morning, afternoon] })
    vi.mocked(api.put).mockResolvedValue({ data: {} })
    const { user } = await renderPage(<ProgramSetup />, { path: '/admin/program-setup' })
    const section = await screen.findByRole('region', { name: 'Ώρες μαθημάτων' })
    const set = await within(section).findByRole('group', { name: 'Πρωινό' })
    expect(within(set).getByRole('heading', { name: 'Πρωινό (δεν ισχύει)' })).toBeInTheDocument()
    expect(within(set).getByText(/Ημέρες: Σάββατο · Ισχύει από 01\/01\/2099 έως 30\/06\/2099/)).toBeInTheDocument()
    expect(within(set).getByText('10:00')).toBeInTheDocument()
    // Sets in their order: the afternoon one first.
    expect(within(section).getAllByRole('group').map(group => group.getAttribute('aria-label'))).toEqual(['Απογευματινό', 'Πρωινό'])

    await user.click(within(section).getByRole('button', { name: 'Επεξεργασία: Απογευματινό' }))
    const dialog = await screen.findByRole('dialog', { name: 'Ώρες: Απογευματινό' })
    await user.click(within(dialog).getByRole('checkbox', { name: 'Ισχύει' }))
    await user.click(within(dialog).getByRole('button', { name: 'Αποθήκευση' }))
    await waitFor(() => expect(api.put).toHaveBeenCalledWith('v1/program/hour-sets/2', expect.objectContaining({ enabled: false, version: 3 })))
  })

  it('fills a new set from the free times in its dialog, and shows why they could not be worked out', async () => {
    signIn(['program_view', 'program_edit'])
    vi.mocked(api.post)
      .mockResolvedValueOnce({ data: { validFrom: '2026-12-18', note: null, hours: [hour(1, '09:00', '09:45'), hour(2, '09:50', '10:35')] } })
      .mockRejectedValueOnce(refusal('error.end_before_start', 'Η λήξη πρέπει να είναι μετά την έναρξη'))
    const { user } = await renderPage(<ProgramSetup />, { path: '/admin/program-setup' })
    const section = await screen.findByRole('region', { name: 'Ώρες μαθημάτων' })
    await user.click(await within(section).findByRole('button', { name: 'Νέο σύνολο ωρών' }))
    const dialog = await screen.findByRole('dialog', { name: 'Νέο σύνολο ωρών' })
    expect(within(dialog).queryByLabelText('1η ώρα: έναρξη')).not.toBeInTheDocument()
    await user.click(within(dialog).getByRole('button', { name: 'Δημιουργία από τις ελεύθερες ώρες' }))
    expect(await within(dialog).findByLabelText('2η ώρα: έναρξη')).toHaveValue('09:50')
    expect(api.post).toHaveBeenCalledWith('v1/program/hour-sets/generate-preview')
    await user.click(within(dialog).getByRole('button', { name: 'Δημιουργία από τις ελεύθερες ώρες' }))
    expect(await within(dialog).findByText('Η λήξη πρέπει να είναι μετά την έναρξη')).toBeInTheDocument()
    // The rows already there stay.
    expect(within(dialog).getByLabelText('1η ώρα: έναρξη')).toHaveValue('09:00')
  })

  it('shows at the card why the first hours could not be worked out from the free times', async () => {
    signIn(['program_view', 'program_edit'])
    answer({ 'v1/program/hour-sets': [] })
    vi.mocked(api.post).mockRejectedValue(refusal('error.end_before_start', 'Η λήξη πρέπει να είναι μετά την έναρξη'))
    const { user } = await renderPage(<ProgramSetup />, { path: '/admin/program-setup' })
    const section = await screen.findByRole('region', { name: 'Ώρες μαθημάτων' })
    await user.click(await within(section).findByRole('button', { name: 'Δημιουργία από τις ελεύθερες ώρες' }))
    expect(await within(section).findByText('Η λήξη πρέπει να είναι μετά την έναρξη')).toBeInTheDocument()
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })

  it('corrects the hours of a version in place', async () => {
    signIn(['program_view', 'program_edit'])
    vi.mocked(api.put).mockResolvedValue({ data: afternoon })
    const { user } = await renderPage(<ProgramSetup />, { path: '/admin/program-setup' })
    const section = await screen.findByRole('region', { name: 'Ώρες μαθημάτων' })
    await user.click(await within(section).findByRole('button', { name: 'Διόρθωση ωρών: Απογευματινό' }))
    const dialog = await screen.findByRole('dialog', { name: 'Διόρθωση ωρών: Απογευματινό' })
    await user.click(within(dialog).getByRole('button', { name: 'Αφαίρεση: 4η' }))
    fireEvent.change(within(dialog).getByLabelText('3η ώρα: λήξη'), { target: { value: '17:50' } })
    await user.click(within(dialog).getByRole('button', { name: 'Αποθήκευση' }))
    await waitFor(() => expect(api.put).toHaveBeenCalledWith('v1/program/hour-sets/2/timings/5', {
      validFrom: '2026-10-05', note: 'από 5/10', hours: [{ number: 1, startTime: '15:15', endTime: '16:00' },
        { number: 2, startTime: '16:05', endTime: '16:50' }, { number: 3, startTime: '17:00', endTime: '17:50' }],
    }))
    expect(successToast).toHaveBeenCalledWith('Οι ώρες αποθηκεύτηκαν')
  })
})
