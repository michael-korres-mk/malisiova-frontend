import { beforeEach, describe, expect, it, vi } from 'vitest'
import { screen, waitFor, within } from '@testing-library/react'
import api from '@/lib/api'
import { session } from '@/lib/session'
import { successToast } from '@/lib/toast'
import { renderPage } from '@/test/render'
import Availability from './Availability'

vi.mock('@/lib/api', async importOriginal => ({
  ...(await importOriginal<object>()),
  default: { get: vi.fn(), post: vi.fn(), put: vi.fn(), delete: vi.fn() },
}))
vi.mock('@/lib/toast', () => ({ successToast: vi.fn(), errorToast: vi.fn(), toastApiError: vi.fn() }))

const ref = (id: number, title: string) => ({ id, title, enabled: true })
const round = (open: boolean) => ({
  id: 3, center: ref(9, 'Κέντρο'), schoolYear: ref(1, '2026-2027'), deadline: '2026-12-31', message: 'Για τον Ιανουάριο',
  openedAt: '2026-12-17T16:11:00', openedBy: ref(2, 'Γραμματεία'), closedAt: null, open,
})
const constraint = (extra: object) => ({
  id: 1, center: ref(9, 'Κέντρο'), schoolYear: ref(1, '2026-2027'), teacher: null, student: null, kind: 'UNAVAILABLE', dayOfWeek: 'MONDAY',
  startTime: '16:00', endTime: '17:00', fromDate: '2026-09-01', toDate: '2027-08-31', note: null, noteShared: true, source: 'SELF',
  modifiedAt: '2026-12-17T16:00:00', changedAfterRound: false, editable: true, version: 0, ...extra,
})

const signIn = (userType: string, authorities: string[]) => session.setState({
  profile: {
    id: 1, userType, students: [], school: { id: 9, title: 'Κέντρο' }, authorities: authorities.map(authority => ({ authority })),
  },
  student: userType === 'GUARDIAN' ? { id: 70, firstName: 'Μαρία', lastName: 'Δοκιμαστική', title: 'Μαρία Δοκιμαστική' } : null,
} as never)
const answer = (answers: Record<string, unknown>) => vi.mocked(api.get).mockImplementation(path =>
  path in answers ? Promise.resolve({ data: answers[path] }) : Promise.reject(new Error(`Unexpected GET ${path}`)))

beforeEach(() => {
  vi.resetAllMocks()
})

describe('availability', () => {
  it('lets a teacher see the open round and enter a weekly constraint', async () => {
    signIn('STAFF', ['availability_self_edit'])
    answer({ 'v1/availability/rounds': [round(true)], 'v1/availability/constraints': [],
      'v1/availability/rounds/3/answers': [{ teacher: ref(1, 'Καθηγητής'), student: null, state: 'ANSWERED', at: '2026-12-17T16:20:00' }] })
    vi.mocked(api.post).mockResolvedValue({ data: constraint({}) })
    const { user } = await renderPage(<Availability />, { path: '/admin/availability' })
    expect(await screen.findByText(/Το φροντιστήριο ζητά τους περιορισμούς σας έως 31\/12\/2026/)).toBeInTheDocument()
    expect(await screen.findByText(/Οι περιορισμοί σας έφτασαν στο φροντιστήριο στις 17\/12\/2026/)).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Τίποτα να προσθέσω' })).not.toBeInTheDocument()
    expect(screen.queryByRole('region', { name: 'Κύκλοι συλλογής' })).not.toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Νέος περιορισμός' }))
    const dialog = await screen.findByRole('dialog', { name: 'Νέος περιορισμός' })
    const save = within(dialog).getByRole('button', { name: 'Αποθήκευση' })
    expect(save).toBeDisabled()
    await user.type(within(dialog).getByLabelText(/Από ώρα/), '16:00')
    await user.type(within(dialog).getByLabelText(/Έως ώρα/), '18:00')
    await user.click(save)
    await waitFor(() => expect(api.post).toHaveBeenCalledWith('v1/availability/constraints', {
      teacherId: null, studentId: null, kind: 'UNAVAILABLE', dayOfWeek: 'MONDAY', startTime: '16:00', endTime: '18:00',
      fromDate: null, toDate: null, note: null, noteShared: true, version: null,
    }))
    expect(successToast).toHaveBeenCalledWith('Ο περιορισμός αποθηκεύτηκε')
  })

  it("lets a guardian enter a whole day for the child, keeping the note private", async () => {
    signIn('GUARDIAN', ['availability_self_edit'])
    answer({ 'v1/availability/rounds': [], 'v1/availability/constraints': [] })
    vi.mocked(api.post).mockResolvedValue({ data: constraint({}) })
    const { user } = await renderPage(<Availability area="guardian" />, { path: '/guardian/availability' })
    await screen.findByRole('region', { name: 'Περιορισμοί: Μαρία Δοκιμαστική' })
    expect(api.get).toHaveBeenCalledWith('v1/availability/constraints', { params: { student: 70 } })
    await user.click(screen.getByRole('button', { name: 'Νέος περιορισμός' }))
    const dialog = await screen.findByRole('dialog', { name: 'Νέος περιορισμός' })
    await user.click(within(dialog).getByRole('button', { name: 'Καλύτερα όχι' }))
    await user.click(within(dialog).getByRole('button', { name: 'Συγκεκριμένες ημέρες' }))
    await user.click(within(dialog).getByRole('checkbox', { name: 'Όλη την ημέρα' }))
    await user.type(within(dialog).getByLabelText(/^Από/), '2027-01-20')
    await user.type(within(dialog).getByRole('textbox', { name: 'Σημείωση' }), 'Γιατρός')
    await user.click(within(dialog).getByRole('checkbox', { name: 'Το φροντιστήριο μπορεί να διαβάσει τη σημείωση' }))
    await user.click(within(dialog).getByRole('button', { name: 'Αποθήκευση' }))
    await waitFor(() => expect(api.post).toHaveBeenCalledWith('v1/availability/constraints', {
      teacherId: null, studentId: 70, kind: 'PREFER_NOT', dayOfWeek: null, startTime: null, endTime: null,
      fromDate: '2027-01-20', toDate: null, note: 'Γιατρός', noteShared: false, version: null,
    }))
  })

  it('lets the secretariat ask for constraints, close the round and see who changed theirs since', async () => {
    signIn('STAFF', ['availability_center_view', 'availability_center_edit'])
    answer({
      'v1/availability/rounds': [],
      'v1/availability/constraints': [
        constraint({ teacher: ref(4, 'Καθηγητής'), noteShared: false, changedAfterRound: true, editable: false }),
        constraint({ id: 2, student: ref(70, 'Μαρία Δοκιμαστική'), source: 'GUARDIAN', note: 'Κολύμβηση', dayOfWeek: null, fromDate: '2027-01-20', toDate: '2027-01-20', startTime: null, endTime: null }),
      ],
    })
    vi.mocked(api.post).mockResolvedValue({ data: round(true) })
    const { user } = await renderPage(<Availability />, { path: '/admin/availability' })
    const list = await screen.findByRole('region', { name: 'Περιορισμοί στο φροντιστήριο' })
    const teacherRow = await within(list).findByRole('row', { name: /Καθηγητής/ })
    expect(within(teacherRow).getByText('κάθε Δευτέρα 16:00–17:00')).toBeInTheDocument()
    expect(within(teacherRow).getByText('δεν κοινοποιήθηκε')).toBeInTheDocument()
    expect(within(teacherRow).getByText('Άλλαξε μετά τον κύκλο')).toBeInTheDocument()
    expect(within(teacherRow).queryByRole('button')).not.toBeInTheDocument()
    expect(within(within(list).getByRole('row', { name: /Μαρία/ })).getByText('20/01/2027, όλη την ημέρα')).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Ζητήστε περιορισμούς' }))
    const dialog = await screen.findByRole('dialog', { name: 'Ζητήστε περιορισμούς' })
    await user.type(within(dialog).getByLabelText(/Προθεσμία/), '2026-12-31')
    await user.type(within(dialog).getByRole('textbox', { name: 'Μήνυμα' }), 'Για τον Ιανουάριο')
    await user.click(within(dialog).getByRole('button', { name: 'Αποστολή' }))
    await waitFor(() => expect(api.post).toHaveBeenCalledWith('v1/availability/rounds', { deadline: '2026-12-31', message: 'Για τον Ιανουάριο' }))
    expect(successToast).toHaveBeenCalledWith('Ειδοποιήθηκαν καθηγητές και κηδεμόνες')
  })

  it('closes an open round early', async () => {
    signIn('STAFF', ['availability_center_view', 'availability_center_edit'])
    answer({ 'v1/availability/rounds': [round(true)], 'v1/availability/constraints': [], 'v1/availability/rounds/3/answers': [
      { teacher: null, student: ref(70, 'Μαρία Δοκιμαστική'), state: 'ANSWERED', at: '2026-12-17T16:20:00' },
      { teacher: ref(4, 'Καθηγητής'), student: null, state: 'WAITING', at: null },
      { teacher: ref(5, 'Καθηγήτρια'), student: null, state: 'NOTHING_TO_ADD', at: '2026-12-17T16:30:00' },
    ] })
    vi.mocked(api.post).mockResolvedValue({ data: round(false) })
    const { user } = await renderPage(<Availability />, { path: '/admin/availability' })
    const rounds = await screen.findByRole('region', { name: 'Κύκλοι συλλογής' })
    expect(await within(rounds).findByText('Σε εξέλιξη')).toBeInTheDocument()
    expect(within(rounds).queryByRole('button', { name: 'Ζητήστε περιορισμούς' })).not.toBeInTheDocument()
    const answers = await within(rounds).findByRole('region', { name: 'Απαντήσεις στον κύκλο της 17/12/2026' })
    expect(await within(answers).findByText('1 απάντησαν, 1 δεν έχουν κάτι να προσθέσουν, 1 δεν απάντησαν ακόμη', { exact: false })).toBeInTheDocument()
    const rows = within(answers).getAllByRole('row').slice(1)
    expect(rows.map(row => row.textContent)).toEqual([
      'Καθηγητής (καθηγητής/τρια)Αναμένεται—',
      'Καθηγήτρια (καθηγητής/τρια)Τίποτα να προσθέσω17/12/2026 16:30',
      'Μαρία Δοκιμαστική (μαθητής/τρια)Απάντησε17/12/2026 16:20',
    ])
    await user.click(within(answers).getByRole('checkbox', { name: 'Μόνο όσοι δεν απάντησαν' }))
    expect(within(answers).getAllByRole('row')).toHaveLength(2)
    await user.click(within(rounds).getByRole('button', { name: 'Κλείσιμο κύκλου' }))
    await waitFor(() => expect(api.post).toHaveBeenCalledWith('v1/availability/rounds/3/close'))
  })

  it('lets a guardian say there is nothing to add for the child', async () => {
    signIn('GUARDIAN', ['availability_self_edit'])
    answer({ 'v1/availability/rounds': [round(true)], 'v1/availability/constraints': [],
      'v1/availability/rounds/3/answers': [{ teacher: null, student: ref(70, 'Μαρία Δοκιμαστική'), state: 'WAITING', at: null }] })
    vi.mocked(api.post).mockResolvedValue({ data: { teacher: null, student: ref(70, 'Μαρία Δοκιμαστική'), state: 'NOTHING_TO_ADD', at: '2026-12-17T17:00:00' } })
    const { user } = await renderPage(<Availability area="guardian" />, { path: '/guardian/availability' })
    expect(await screen.findByText(/ή δηλώστε ότι δεν έχετε κάτι να προσθέσετε/)).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Τίποτα να προσθέσω' }))
    await waitFor(() => expect(api.post).toHaveBeenCalledWith('v1/availability/rounds/3/nothing-to-add', { studentId: 70 }))
    expect(successToast).toHaveBeenCalledWith('Η απάντησή σας στάλθηκε')
  })
})
