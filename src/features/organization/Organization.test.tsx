import { beforeEach, describe, expect, it, vi } from 'vitest'
import { screen, waitFor, within } from '@testing-library/react'
import api from '@/lib/api'
import { isoDate } from '@/lib/format'
import { session } from '@/lib/session'
import { renderPage } from '@/test/render'
import { answerGets } from '@/test/mockApi'
import { group, roster } from '@/test/fixtures'
import { SchoolYearsList } from './SchoolYears'
import { GroupEdit } from './Groups'
import { StudentEdit, StudentsList } from './Students'

vi.mock('@/lib/api', async importOriginal => ({
  ...(await importOriginal<object>()),
  default: { get: vi.fn(), post: vi.fn(), put: vi.fn(), delete: vi.fn() },
}))
vi.mock('@/lib/toast', () => ({ successToast: vi.fn(), errorToast: vi.fn(), toastApiError: vi.fn() }))

const admin = (...rights: string[]) => session.setState({
  profile: { id: 1, userType: 'STAFF', students: [], school: { id: 9, title: 'Κέντρο' }, authorities: rights.map(authority => ({ authority })) },
})
const years = [
  { id: 1, title: '2025-2026', startDate: '2025-09-01', endDate: '2026-08-31', current: false, enabled: true },
  { id: 2, title: '2026-2027', startDate: '2026-09-01', endDate: '2027-08-31', current: true, enabled: true },
]

beforeEach(() => vi.resetAllMocks())

describe('school years', () => {
  it('lists the newest first and makes an earlier year current', async () => {
    admin('general_mainparameter_view', 'general_mainparameter_edit')
    answerGets({ 'v1/school-years': years })
    vi.mocked(api.post).mockResolvedValue({ data: {} })
    const { user } = await renderPage(<SchoolYearsList />)

    await screen.findByText('2025-2026')
    const rows = screen.getAllByRole('row')
    expect(within(rows[1]).getByText('2026-2027')).toBeInTheDocument()
    expect(within(rows[1]).getByText('Τρέχουσα περίοδος')).toBeInTheDocument()
    expect(within(rows[1]).queryByRole('button', { name: 'Ορισμός ως τρέχουσα' })).toBeNull()
    await user.click(within(rows[2]).getByRole('button', { name: 'Ορισμός ως τρέχουσα' }))
    expect(api.post).toHaveBeenCalledWith('v1/school-years/1/make-current')
    // No create or delete without those rights.
    expect(screen.queryByRole('link', { name: 'Νέα εκπαιδευτική περίοδος' })).toBeNull()
    expect(screen.queryByRole('button', { name: 'Διαγραφή' })).toBeNull()
  })
})

describe('group', () => {
  it('enrolls a student on a date and withdraws another', async () => {
    admin('structure_view', 'students_edit')
    answerGets({
      'v1/groups/5': { group: group(5, 'Α1', [[3, 'Μαθηματικά']], { students: 1 }), teachers: [] },
      'v1/groups/5/teachers': [],
      'v1/groups/5/students': roster(5, [1, 'Αλεξίου Άννα']),
      'v1/grade-levels': [],
      'v1/school-years': years,
      'v1/students': { content: [{ id: 2, firstName: 'Βασίλης', lastName: 'Βασιλείου' }], totalElements: 1 },
    })
    vi.mocked(api.post).mockResolvedValue({ data: {} })
    const { user } = await renderPage(<GroupEdit id="5" search={{ mode: 'view' }} />)

    const anna = (await screen.findByText('Αλεξίου Άννα')).closest('tr')!
    await user.click(screen.getByRole('combobox', { name: /Μαθητής/ }))
    await user.click(await screen.findByRole('option', { name: 'Βασιλείου Βασίλης' }))
    await user.click(screen.getByRole('button', { name: 'Εγγραφή' }))
    await waitFor(() => expect(api.post).toHaveBeenCalledWith('v1/groups/5/students', { studentId: 2, enrolledOn: isoDate() }))

    await user.click(within(anna).getByRole('button', { name: 'Αποχώρηση' }))
    await waitFor(() => expect(api.post).toHaveBeenCalledWith('v1/groups/5/students/1/withdraw', { leftOn: isoDate() }))
  })
})

describe('students', () => {
  it('searches by name and status, page by page', async () => {
    admin('students_view')
    answerGets({
      'v1/students': { content: [{ id: 4, firstName: 'Άννα', lastName: 'Αλεξίου', registrationNumber: 'A-1', enabled: true }], totalElements: 1 },
      'v1/school-years': years,
      'v1/groups': [group(5, 'Α1')],
    })
    const { user } = await renderPage(<StudentsList />)

    expect(await screen.findByText('A-1')).toBeInTheDocument()
    await user.type(screen.getByRole('textbox', { name: 'Αναζήτηση' }), 'Αλε')
    await waitFor(() => expect(api.get).toHaveBeenLastCalledWith('v1/students', { params: expect.objectContaining({ q: 'Αλε', page: 0, size: 25 }) }))
    // Only viewing: no new student, rows open read-only.
    expect(screen.queryByRole('link', { name: 'Νέος μαθητής' })).toBeNull()
    expect(screen.getByRole('link', { name: 'Προβολή' })).toHaveAttribute('href', '/admin/students-edit/4?mode=view')
  })
})

describe('pickers', () => {
  it('assigns a teacher from the /v1 teacher list, without users_view', async () => {
    admin('structure_view', 'structure_edit')
    answerGets({
      'v1/groups/5': { group: group(5, 'Α1', [[3, 'Μαθηματικά']]), teachers: [] },
      'v1/groups/5/teachers': [],
      'v1/groups/5/students': [],
      'v1/grade-levels': [],
      'v1/school-years': years,
      'v1/students': { content: [], totalElements: 0 },
      'v1/teachers': [{ id: 7, title: 'Γιώργος Παπαδόπουλος', enabled: true }],
    })
    vi.mocked(api.post).mockResolvedValue({ data: {} })
    const { user } = await renderPage(<GroupEdit id="5" search={{ mode: 'view' }} />)

    await user.click(await screen.findByRole('combobox', { name: /Καθηγητής/ }))
    await user.click(await screen.findByRole('option', { name: 'Γιώργος Παπαδόπουλος' }))
    await user.click(screen.getByRole('button', { name: 'Ανάθεση' }))
    await waitFor(() => expect(api.post).toHaveBeenCalledWith('v1/groups/5/teachers', { teacherId: 7, lessonId: null }))
    expect(vi.mocked(api.get).mock.calls.map(([path]) => path)).not.toContain('users/search')
  })

  it('finds a parent account by name and links it', async () => {
    admin('students_view', 'students_edit')
    const answers: Record<string, unknown> = {
      'v1/students/4': { student: { id: 4, firstName: 'Άννα', lastName: 'Αλεξίου', enabled: true }, enrollments: [], guardians: [] },
      'v1/students/4/guardians': [],
      'v1/school-years': years,
      'v1/groups': [],
    }
    const searched: unknown[] = []
    vi.mocked(api.get).mockImplementation((path, config) => {
      if (path === 'v1/guardians') {
        const q = (config?.params as { q?: string } | undefined)?.q
        searched.push(q)
        return Promise.resolve({ data: q === 'Παπ' ? [{ id: 8, title: 'Μαρία Παπαδάκη', enabled: true }] : [] })
      }
      return path in answers ? Promise.resolve({ data: answers[path] }) : Promise.reject(new Error(`Unexpected GET ${path}`))
    })
    vi.mocked(api.put).mockResolvedValue({ data: [] })
    const { user } = await renderPage(<StudentEdit id="4" search={{ mode: 'view' }} />)

    await user.type(await screen.findByRole('combobox', { name: 'Λογαριασμός γονέα' }), 'Παπ')
    await user.click(await screen.findByRole('option', { name: 'Μαρία Παπαδάκη' }))
    expect(searched).toContain('Παπ')
    await user.click(screen.getByRole('button', { name: 'Σύνδεση' }))
    await waitFor(() => expect(api.put).toHaveBeenCalledWith('v1/students/4/guardians/8'))
  })
})
