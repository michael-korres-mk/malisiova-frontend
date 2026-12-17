import { beforeEach, describe, expect, it, vi } from 'vitest'
import { screen, waitFor, within } from '@testing-library/react'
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

const settings = { lessonMinutes: 45, breakMinutes: 15, dayStart: '15:00', dayEnd: '21:00', gridMinutes: 5, timeZone: 'Europe/Athens' }
const answers: Record<string, unknown> = {
  'v1/school-years': [{ id: 1, title: '2026-2027', startDate: '2026-09-01', endDate: '2027-08-31', current: true, enabled: true },
    { id: 2, title: '2027-2028', startDate: '2027-09-01', endDate: '2028-08-31', current: false, enabled: true }],
  'v1/school-years/current': { id: 1, title: '2026-2027', startDate: '2026-09-01', endDate: '2027-08-31', current: true, enabled: true },
  'v1/program/settings': settings,
  'v1/program/rooms': [{ id: 1, title: 'Αίθουσα 1', capacity: 10, enabled: true }],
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

beforeEach(() => {
  vi.resetAllMocks()
  vi.mocked(api.get).mockImplementation(path => path in answers ? Promise.resolve({ data: answers[path] }) : Promise.reject(new Error(`Unexpected GET ${path}`)))
})

describe('program setup', () => {
  it('warns which weekly lessons new settings would no longer fit, then saves them', async () => {
    signIn(['program_view', 'program_edit'])
    vi.mocked(api.put).mockResolvedValue({ data: settings })
    vi.mocked(api.post).mockResolvedValue({ data: [
      { slotId: 4, label: 'Μαθηματικά — Α1', when: 'κάθε Δευτέρα 16:05–16:50', offGrid: true, outsideDay: false },
    ] })
    const { user } = await renderPage(<ProgramSetup />, { path: '/admin/program-setup' })
    const section = await screen.findByRole('region', { name: 'Ώρες' })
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
})
