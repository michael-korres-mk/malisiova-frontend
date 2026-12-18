import { useState } from 'react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { QueryClientProvider } from '@tanstack/react-query'
import { createMemoryHistory, createRouter, RouterProvider } from '@tanstack/react-router'
import api from '@/lib/api'
import { session } from '@/lib/session'
import { isoDate } from '@/lib/format'
import { toastApiError } from '@/lib/toast'
import { mondayOf } from '@/features/program/layout'
import { renderPage, testQueryClient } from '@/test/render'
import { routeTree } from '@/routeTree.gen'
import { monthGrid, viewRange, type CalendarViewName } from './agenda'
import { toEntry } from './appointments'
import OfficeCalendar from './OfficeCalendar'

vi.mock('@/lib/api', async importOriginal => ({
  ...(await importOriginal<object>()),
  default: { get: vi.fn(), post: vi.fn(), put: vi.fn(), delete: vi.fn() },
}))
vi.mock('@/lib/toast', () => ({ successToast: vi.fn(), errorToast: vi.fn(), toastApiError: vi.fn() }))

const today = isoDate()
const ref = (id: number, title: string) => ({ id, title, enabled: true })
const SECRETARIAT = ['office_notes_view', 'office_notes_edit', 'calendar_view', 'calendar_edit', 'mail_view', 'program_view',
  'announcements_view', 'announcements_edit', 'attendance_view', 'attendance_edit']

const staff = (...rights: string[]) => session.setState({
  profile: { id: 1, userType: 'STAFF', firstName: 'Μαρία', lastName: 'Γεωργίου', students: [], school: { id: 9, title: 'Κέντρο' },
    authorities: rights.map(authority => ({ authority })) },
  me: null, student: null,
} as never)

const council = {
  id: 'appointment:12', type: 'APPOINTMENT', kind: 'COUNCIL', date: today, startTime: '10:00', endTime: '11:00', title: 'Σύλλογος Β',
  place: 'Γραφείο', notes: null, state: 'SCHEDULED', colorKey: 'office:COUNCIL', refs: { appointmentId: 12 }, availableActions: ['open', 'edit', 'delete'],
}
const meeting = {
  id: 'meeting:34', type: 'MEETING', kind: 'PARENT_MEETING', date: today, startTime: '12:00', endTime: '12:30', title: 'Συνάντηση με κηδεμόνα',
  state: 'SCHEDULED', colorKey: 'meeting', refs: { meetingId: 34, guardian: ref(5, 'Ε. Νικολάου') }, availableActions: ['open'],
}
const program = {
  timeZone: 'Europe/Athens', range: { from: today, to: today }, grid: { minutes: 5, dayStart: '09:00', dayEnd: '21:00' },
  resources: [{ id: 'room:3', type: 'ROOM', title: 'Αίθουσα 1' }, { id: 'teacher:4', type: 'TEACHER', title: 'Κ. Παπαδόπουλος' }],
  items: [{ id: 'session:8', type: 'SESSION', date: today, startTime: '16:00', endTime: '17:00', title: 'Μαθηματικά — Α1',
    resourceIds: ['room:3', 'teacher:4'], state: 'SCHEDULED', badges: [], refs: {}, availableActions: ['open'] }],
  background: [],
}
const note = (id: number, priority: 'SOS' | 'TASK', title: string, done = false) => ({
  id, priority, title, detail: null, dueAt: null, done, doneAt: done ? `${today}T09:00:00` : null,
  createdAt: `${today}T08:30:00`, createdBy: ref(2, 'Ελένη Γραμματεία'), version: 1,
})

let answers: Record<string, unknown>
beforeEach(() => {
  vi.resetAllMocks()
  answers = {
    'v1/office/calendar': { timeZone: 'Europe/Athens', range: { from: today, to: today }, items: [council, meeting] },
    'v1/program/calendar': program,
    'v1/office/notes': [note(1, 'SOS', 'Τηλέφωνο στον κ. Δήμου'), note(2, 'TASK', 'Βεβαιώσεις φοίτησης')],
    'v1/office/notes/counts': { openSos: 1, openTasks: 1 },
    'v1/office/mail': { centerId: 9, webmailUrl: 'https://webmail.example.gr/', editable: false },
    'v1/office/appointments/12': { id: 12, kind: 'COUNCIL', title: 'Σύλλογος Β', start: `${today}T10:00:00`, end: `${today}T11:00:00`,
      place: 'Γραφείο', notes: null, createdBy: ref(2, 'Ελένη Γραμματεία'), createdAt: `${today}T08:00:00`, version: 4 },
  }
  vi.mocked(api.get).mockImplementation(path => Promise.resolve({
    data: path in answers ? answers[path] : { content: [], totalElements: 0, number: 0, size: 20 },
  }))
  vi.mocked(api.post).mockResolvedValue({ data: {} })
  vi.mocked(api.put).mockResolvedValue({ data: {} })
})

/** The whole application at an address, as in the browser. */
async function openApp(path: string) {
  const queryClient = testQueryClient()
  const router = createRouter({ routeTree, context: { queryClient }, history: createMemoryHistory({ initialEntries: [path] }) })
  await router.load()
  render(<QueryClientProvider client={queryClient}><RouterProvider router={router} /></QueryClientProvider>)
  return { router, user: userEvent.setup() }
}

function Calendar({ creating = false }: { creating?: boolean }) {
  const [view, setView] = useState<CalendarViewName>('week')
  const [date, setDate] = useState(today)
  const [lessons, setLessons] = useState(false)
  const [adding, setAdding] = useState(creating)
  return (
    <OfficeCalendar view={view} date={date} onNavigate={next => { setView(next.view); setDate(next.date) }}
      showLessons={lessons} onShowLessons={setLessons} creating={adding} onCreated={() => setAdding(false)} />
  )
}

describe('office agenda helpers @COM-CAL-001', () => {
  it('shows six weeks for a month, Monday first, and a week from Monday to Sunday', () => {
    const grid = monthGrid('2026-12-17')
    expect([grid.length, grid[0], grid[41]]).toEqual([42, '2026-11-30', '2027-01-10'])
    expect(viewRange('week', '2026-12-17')).toEqual({ from: '2026-12-14', to: '2026-12-20' })
  })

  it('lets appointments be changed only with the edit action; meetings stay read-only', () => {
    expect(toEntry(council as never)).toMatchObject({ kind: 'council', readOnly: false, appointmentId: 12, detail: 'Γραφείο' })
    expect(toEntry(meeting as never)).toMatchObject({ kind: 'meeting', readOnly: true, detail: 'Ε. Νικολάου' })
  })
})

describe('office calendar @COM-CAL-001', () => {
  it('opens on the week with appointments and meetings; lessons are drawn read-only only when asked', async () => {
    staff(...SECRETARIAT)
    const { user } = await renderPage(<Calendar />)
    expect(await screen.findByRole('button', { name: /10:00–11:00 · Σύλλογος Β · Γραφείο · Σύλλογος διδασκόντων/ })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /12:00–12:30 · Συνάντηση με κηδεμόνα · Ε. Νικολάου · Συνάντηση με γονέα/ })).toBeInTheDocument()
    const monday = mondayOf(today)
    expect(api.get).toHaveBeenCalledWith('v1/office/calendar', { params: viewRange('week', monday) })
    expect(screen.getByRole('button', { name: 'Εβδομάδα' })).toHaveAttribute('aria-pressed', 'true')
    expect(screen.queryByRole('button', { name: /Μαθηματικά — Α1/ })).not.toBeInTheDocument()
    expect(api.get).not.toHaveBeenCalledWith('v1/program/calendar', expect.anything())

    await user.click(screen.getByLabelText('Εμφάνιση μαθημάτων'))
    const lesson = await screen.findByRole('button', { name: /16:00–17:00 · Μαθηματικά — Α1 · Αίθουσα 1 · Κ. Παπαδόπουλος/ })
    expect(lesson).toHaveClass('mv-agenda__item--lesson')
    await user.click(lesson)
    expect(await screen.findByText('Τα μαθήματα αλλάζουν στην οθόνη Πρόγραμμα')).toBeInTheDocument()
  })

  it('opens a meeting read-only and an appointment for change', async () => {
    staff(...SECRETARIAT)
    const { user } = await renderPage(<Calendar />)
    await user.click(await screen.findByRole('button', { name: /Συνάντηση με κηδεμόνα/ }))
    const details = await screen.findByRole('dialog')
    expect(within(details).getByText('Συνάντηση με γονέα')).toBeInTheDocument()
    await user.click(within(details).getByRole('button', { name: 'Κλείσιμο' }))

    await user.click(await screen.findByRole('button', { name: /Σύλλογος Β/ }))
    const form = await screen.findByRole('dialog', { name: 'Αλλαγή ραντεβού' })
    expect(within(form).getByLabelText(/Τίτλος/)).toHaveValue('Σύλλογος Β')
    expect(within(form).getByLabelText(/Χώρος/)).toHaveValue('Γραφείο')
  })

  it('deletes an appointment without loading it again', async () => {
    staff(...SECRETARIAT)
    vi.mocked(api.delete).mockResolvedValue({ data: undefined })
    const { user } = await renderPage(<Calendar />)
    await user.click(await screen.findByRole('button', { name: /Σύλλογος Β/ }))
    const form = await screen.findByRole('dialog', { name: 'Αλλαγή ραντεβού' })
    const loads = () => vi.mocked(api.get).mock.calls.filter(([path]) => path === 'v1/office/appointments/12').length
    expect(loads()).toBe(1)
    await user.click(within(form).getByRole('button', { name: 'Διαγραφή' }))
    await user.click(within(form).getByRole('button', { name: 'Διαγραφή' }))
    await waitFor(() => expect(api.delete).toHaveBeenCalledWith('v1/office/appointments/12'))
    await waitFor(() => expect(screen.queryByRole('dialog', { name: 'Αλλαγή ραντεβού' })).not.toBeInTheDocument())
    expect(loads()).toBe(1)
  })

  it('adds an appointment, stored in Malisiova', async () => {
    staff(...SECRETARIAT)
    const { user } = await renderPage(<Calendar creating />)
    const form = await screen.findByRole('dialog', { name: 'Νέο ραντεβού' })
    await user.click(within(form).getByRole('button', { name: 'Αποθήκευση' }))
    expect(within(form).getByText('Συμπληρώστε το πεδίο.')).toBeInTheDocument()
    await user.type(within(form).getByLabelText(/Τίτλος/), 'Παράδοση βιβλίων')
    await user.click(within(form).getByRole('button', { name: 'Αποθήκευση' }))
    await waitFor(() => expect(api.post).toHaveBeenCalledWith('v1/office/appointments', {
      kind: 'APPOINTMENT', title: 'Παράδοση βιβλίων', start: `${today}T10:00:00`, end: `${today}T11:00:00`, place: null, notes: null,
    }))
  })

  it('without calendar_edit, an appointment opens read-only and nothing can be added', async () => {
    staff('calendar_view')
    answers['v1/office/calendar'] = { timeZone: 'Europe/Athens', range: {}, items: [{ ...council, availableActions: ['open'] }] }
    const { user } = await renderPage(<Calendar creating />)
    await user.click(await screen.findByRole('button', { name: /Σύλλογος Β/ }))
    expect(await screen.findByRole('dialog', { name: 'Σύλλογος Β' })).toBeInTheDocument()
    expect(screen.queryByRole('dialog', { name: 'Νέο ραντεβού' })).not.toBeInTheDocument()
    expect(screen.queryByLabelText('Εμφάνιση μαθημάτων')).not.toBeInTheDocument()
  })
})

/** A save refused by the API: 409 stale version, or 404 when the record was deleted. */
const refused = (status: number, code: string) => Object.assign(new Error(code), { response: { status, data: { status, code } } })

describe('stale saves @COM-CAL-001 @COM-NOTE-001', () => {
  it('sends the appointment version; on 409 keeps the dialog, explains, and loads the latest version on request', async () => {
    staff(...SECRETARIAT)
    vi.mocked(api.put).mockRejectedValueOnce(refused(409, 'error.stale_version'))
    const { user } = await renderPage(<Calendar />)
    await user.click(await screen.findByRole('button', { name: /Σύλλογος Β/ }))
    const form = await screen.findByRole('dialog', { name: 'Αλλαγή ραντεβού' })
    await user.clear(within(form).getByLabelText(/Χώρος/))
    await user.type(within(form).getByLabelText(/Χώρος/), 'Αίθουσα 2')
    await user.click(within(form).getByRole('button', { name: 'Αποθήκευση' }))
    await waitFor(() => expect(api.put).toHaveBeenCalledWith('v1/office/appointments/12', expect.objectContaining({ place: 'Αίθουσα 2', version: 4 })))
    expect(await within(form).findByText(/Κάποιος άλλος άλλαξε αυτό το ραντεβού στο μεταξύ/)).toBeInTheDocument()
    expect(within(form).getByLabelText(/Χώρος/)).toHaveValue('Αίθουσα 2')
    expect(within(form).getByRole('button', { name: 'Αποθήκευση' })).toBeDisabled()
    expect(toastApiError).not.toHaveBeenCalled()

    answers['v1/office/appointments/12'] = { ...(answers['v1/office/appointments/12'] as object), title: 'Σύλλογος Γ', version: 5 }
    await user.click(within(form).getByRole('button', { name: 'Φόρτωση τελευταίας έκδοσης' }))
    const fresh = await screen.findByRole('dialog', { name: 'Αλλαγή ραντεβού' })
    await waitFor(() => expect(within(fresh).getByLabelText(/Τίτλος/)).toHaveValue('Σύλλογος Γ'))
    expect(within(fresh).getByLabelText(/Χώρος/)).toHaveValue('Γραφείο')
    expect(within(fresh).queryByText(/Κάποιος άλλος/)).not.toBeInTheDocument()
    await user.click(within(fresh).getByRole('button', { name: 'Αποθήκευση' }))
    await waitFor(() => expect(api.put).toHaveBeenLastCalledWith('v1/office/appointments/12', expect.objectContaining({ title: 'Σύλλογος Γ', version: 5 })))
  })

  it('tells when the appointment was deleted meanwhile', async () => {
    staff(...SECRETARIAT)
    vi.mocked(api.put).mockRejectedValueOnce(refused(404, 'error.not_found'))
    const { user } = await renderPage(<Calendar />)
    await user.click(await screen.findByRole('button', { name: /Σύλλογος Β/ }))
    const form = await screen.findByRole('dialog', { name: 'Αλλαγή ραντεβού' })
    await user.click(within(form).getByRole('button', { name: 'Αποθήκευση' }))
    expect(await within(form).findByText('Το ραντεβού διαγράφηκε στο μεταξύ.')).toBeInTheDocument()
    expect(within(form).getByRole('button', { name: 'Αποθήκευση' })).toBeDisabled()
  })

  it('sends the note version; on 409 keeps the dialog and loads the latest version on request', async () => {
    staff(...SECRETARIAT)
    vi.mocked(api.put).mockRejectedValueOnce(refused(409, 'error.stale_version'))
    const { user } = await openApp('/office/notes')
    await user.click(await screen.findByRole('button', { name: 'Επεξεργασία: Τηλέφωνο στον κ. Δήμου' }))
    const form = await screen.findByRole('dialog', { name: 'Αλλαγή σημείωσης' })
    await user.type(within(form).getByLabelText(/Λεπτομέρειες/), 'Μετά τις 5')
    await user.click(within(form).getByRole('button', { name: 'Αποθήκευση' }))
    await waitFor(() => expect(api.put).toHaveBeenCalledWith('v1/office/notes/1', expect.objectContaining({ detail: 'Μετά τις 5', version: 1 })))
    expect(await within(form).findByText(/Κάποιος άλλος άλλαξε αυτή τη σημείωση στο μεταξύ/)).toBeInTheDocument()
    expect(within(form).getByLabelText(/Λεπτομέρειες/)).toHaveValue('Μετά τις 5')
    expect(toastApiError).not.toHaveBeenCalled()

    answers['v1/office/notes'] = [{ ...note(1, 'SOS', 'Τηλέφωνο στον κ. Δήμου (έγινε)'), version: 3 }, note(2, 'TASK', 'Βεβαιώσεις φοίτησης')]
    await user.click(within(form).getByRole('button', { name: 'Φόρτωση τελευταίας έκδοσης' }))
    const fresh = await screen.findByRole('dialog', { name: 'Αλλαγή σημείωσης' })
    await waitFor(() => expect(within(fresh).getByLabelText(/Τίτλος/)).toHaveValue('Τηλέφωνο στον κ. Δήμου (έγινε)'))
    expect(api.get).toHaveBeenCalledWith('v1/office/notes', { params: { includeDone: true } })
    await user.click(within(fresh).getByRole('button', { name: 'Αποθήκευση' }))
    await waitFor(() => expect(api.put).toHaveBeenLastCalledWith('v1/office/notes/1', expect.objectContaining({ version: 3 })))
  })
})

describe('office notes @COM-NOTE-001', () => {
  it('lists the center notes with who added them, and ticks one done', async () => {
    staff(...SECRETARIAT)
    const { user } = await openApp('/office/notes')
    expect(await screen.findByRole('heading', { name: 'Σημειώσεις' })).toBeInTheDocument()
    const row = (await screen.findByText('Τηλέφωνο στον κ. Δήμου')).closest('tr')!
    expect(within(row).getByText('SOS')).toBeInTheDocument()
    expect(within(row).getByText(/Ελένη Γραμματεία/)).toBeInTheDocument()
    expect(api.get).toHaveBeenCalledWith('v1/office/notes', { params: { includeDone: false } })
    await user.click(within(row).getByRole('checkbox', { name: 'Έγινε: Τηλέφωνο στον κ. Δήμου' }))
    await waitFor(() => expect(api.put).toHaveBeenCalledWith('v1/office/notes/1/done', { done: true }))
  })

  it('adds a note with a priority', async () => {
    staff(...SECRETARIAT)
    const { user } = await openApp('/office/notes')
    await user.click(await screen.findByRole('button', { name: 'Νέα σημείωση' }))
    const form = await screen.findByRole('dialog', { name: 'Νέα σημείωση' })
    await user.click(within(form).getByLabelText('SOS'))
    await user.type(within(form).getByLabelText(/Τίτλος/), 'Κλειδιά αίθουσας 2')
    await user.click(within(form).getByRole('button', { name: 'Αποθήκευση' }))
    await waitFor(() => expect(api.post).toHaveBeenCalledWith('v1/office/notes', { priority: 'SOS', title: 'Κλειδιά αίθουσας 2', detail: null, dueAt: null }))
  })

  it('shows notes read-only without office_notes_edit', async () => {
    staff('office_notes_view')
    await openApp('/office/notes')
    expect(await screen.findByRole('checkbox', { name: 'Έγινε: Τηλέφωνο στον κ. Δήμου' })).toBeDisabled()
    expect(screen.queryByRole('button', { name: 'Νέα σημείωση' })).not.toBeInTheDocument()
  })
})

describe('office mail @COM-MAIL-001', () => {
  it('frames the center webmail and offers it in a new tab', async () => {
    staff('mail_view')
    await openApp('/office/mail')
    const frame = await screen.findByTitle('Αλληλογραφία κέντρου')
    expect(frame).toHaveAttribute('src', 'https://webmail.example.gr/')
    expect(screen.getByRole('link', { name: 'Άνοιγμα σε νέα καρτέλα' })).toHaveAttribute('target', '_blank')
    expect(screen.queryByRole('button', { name: 'Διεύθυνση webmail' })).not.toBeInTheDocument()
  })

  it('shows a webmail address that is not https as not set: no link, no frame', async () => {
    staff('mail_view')
    answers['v1/office/mail'] = { centerId: 9, webmailUrl: 'javascript:alert(1)', editable: false }
    await openApp('/office/mail')
    expect(await screen.findByText('Δεν έχει οριστεί ακόμη διεύθυνση webmail για αυτό το κέντρο.')).toBeInTheDocument()
    expect(screen.queryByTitle('Αλληλογραφία κέντρου')).not.toBeInTheDocument()
    expect(screen.queryByRole('link', { name: 'Άνοιγμα σε νέα καρτέλα' })).not.toBeInTheDocument()
  })

  it('lets an administrator set an https address only', async () => {
    staff('mail_view', 'mail_edit')
    answers['v1/office/mail'] = { centerId: 9, webmailUrl: null, editable: true }
    const { user } = await openApp('/office/mail')
    expect(await screen.findByText('Δεν έχει οριστεί ακόμη διεύθυνση webmail για αυτό το κέντρο.')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Διεύθυνση webmail' }))
    const form = await screen.findByRole('dialog')
    await user.type(within(form).getByLabelText('Διεύθυνση του webmail του κέντρου'), 'http://mail.example.gr')
    await user.click(within(form).getByRole('button', { name: 'Αποθήκευση' }))
    expect(within(form).getByText('Γράψτε μια διεύθυνση https')).toBeInTheDocument()
    expect(api.put).not.toHaveBeenCalled()
    await user.clear(within(form).getByLabelText('Διεύθυνση του webmail του κέντρου'))
    await user.type(within(form).getByLabelText('Διεύθυνση του webmail του κέντρου'), 'https://mail.example.gr')
    await user.click(within(form).getByRole('button', { name: 'Αποθήκευση' }))
    await waitFor(() => expect(api.put).toHaveBeenCalledWith('v1/office/mail', { webmailUrl: 'https://mail.example.gr' }))
  })
})

describe('office home by rights @ORG-ROL-003 @SEC-NAV-001', () => {
  it('shows the Secretariat its notes, lessons, calendar, mail and the six quick actions', async () => {
    staff(...SECRETARIAT)
    await openApp('/admin')
    const summary = await screen.findByRole('region', { name: 'Σύνοψη' })
    await waitFor(() => expect(within(summary).getByText('SOS').previousSibling).toHaveTextContent('1'))
    expect(await screen.findByText('Βεβαιώσεις φοίτησης')).toBeInTheDocument()
    const quick = screen.getByRole('region', { name: 'Γρήγορες ενέργειες' })
    expect(within(quick).getAllByRole('link').length + within(quick).getAllByRole('button').length).toBe(6)
    expect(screen.getByRole('region', { name: 'Ημερολόγιο' })).toBeInTheDocument()
    expect(screen.getByRole('region', { name: 'Αλληλογραφία' })).toBeInTheDocument()
    expect((await screen.findAllByText('Μαθηματικά — Α1')).length).toBeGreaterThan(0)
  })

  it('gives each part only to who holds its right', async () => {
    staff('office_notes_view', 'mail_view')
    await openApp('/admin')
    expect(await screen.findByRole('region', { name: 'Σύνοψη' })).toBeInTheDocument()
    expect(screen.queryByRole('region', { name: 'Ημερολόγιο' })).not.toBeInTheDocument()
    const quick = screen.getByRole('region', { name: 'Γρήγορες ενέργειες' })
    expect(within(quick).getAllByRole('link').map(link => link.textContent)).toEqual(['Νέο email'])
    expect(within(quick).queryByRole('button')).not.toBeInTheDocument()
  })

  it('offers Attendance only to who may open it, and no mail link for a webmail address that is not https', async () => {
    staff('office_notes_view', 'attendance_edit', 'mail_view')
    answers['v1/office/mail'] = { centerId: 9, webmailUrl: 'javascript:alert(1)', editable: false }
    await openApp('/admin')
    const quick = await screen.findByRole('region', { name: 'Γρήγορες ενέργειες' })
    expect(within(quick).queryByRole('link', { name: 'Παρουσίες' })).not.toBeInTheDocument()
    const mail = screen.getByRole('region', { name: 'Αλληλογραφία' })
    expect(await within(mail).findByText('Δεν έχει οριστεί ακόμη διεύθυνση webmail για αυτό το κέντρο.')).toBeInTheDocument()
    expect(within(mail).queryByRole('link', { name: 'Άνοιγμα σε νέα καρτέλα' })).not.toBeInTheDocument()
  })

  it('keeps the section cards for staff without the office rights', async () => {
    staff('attendance_view')
    await openApp('/admin')
    await waitFor(() => expect(screen.queryByRole('region', { name: 'Σύνοψη' })).not.toBeInTheDocument())
    expect(api.get).not.toHaveBeenCalledWith('v1/office/notes', expect.anything())
  })
})
