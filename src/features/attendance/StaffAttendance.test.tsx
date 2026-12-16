import { beforeEach, describe, expect, it, vi } from 'vitest'
import { screen, waitFor, within } from '@testing-library/react'
import api from '@/lib/api'
import { isoDate } from '@/lib/format'
import { session } from '@/lib/session'
import { successToast } from '@/lib/toast'
import { renderPage } from '@/test/render'
import { answerGets } from '@/test/mockApi'
import { group } from '@/test/fixtures'
import StaffAttendance from './StaffAttendance'

vi.mock('@/lib/api', async importOriginal => ({
  ...(await importOriginal<object>()),
  default: { get: vi.fn(), post: vi.fn(), put: vi.fn(), delete: vi.fn() },
}))
vi.mock('@/lib/toast', () => ({ successToast: vi.fn(), errorToast: vi.fn(), toastApiError: vi.fn() }))

const entries = [
  { studentId: 1, studentName: 'Αλεξίου Άννα', status: null, justified: false, note: null },
  { studentId: 2, studentName: 'Βασιλείου Βασίλης', status: null, justified: false, note: null },
]

beforeEach(() => {
  vi.resetAllMocks()
  session.setState({ profile: { id: 1, userType: 'STAFF', students: [], authorities: [], school: { id: 9, title: 'Κέντρο' } } })
  answerGets({
    'v1/groups': [group(5, 'Α1', [[3, 'Μαθηματικά']])],
    'v1/attendance/lessons': [
      { sessionId: 40, date: isoDate(), startTime: '16:00', endTime: '16:45', lesson: { id: 3, title: 'Μαθηματικά' },
        teacher: { id: 1, title: 'Καθηγητής' }, kind: 'REGULAR', status: 'SCHEDULED', held: null, recorded: 0 },
    ],
    'v1/attendance/lessons/40': { sessionId: 40, held: null, entries },
    'v1/attendance/groups/5/summary': [
      { studentId: 1, studentName: 'Αλεξίου Άννα', totals: { late: 1, absent: 2, justifiedAbsences: 1, unjustifiedAbsences: 1 } },
      { studentId: 2, studentName: 'Βασιλείου Βασίλης', totals: { late: 0, absent: 0, justifiedAbsences: 0, unjustifiedAbsences: 0 } },
    ],
  })
})

describe('attendance', () => {
  it('takes the attendance of a lesson', async () => {
    vi.mocked(api.put).mockImplementation((_path, body) => Promise.resolve({ data: { entries: (body as { entries: object[] }).entries } }))
    const { user, container } = await renderPage(<StaffAttendance />)

    // The group's only lesson that day is picked by itself.
    await screen.findByText('Αλεξίου Άννα')
    expect(api.get).toHaveBeenCalledWith('v1/attendance/lessons', { params: { groupId: 5, date: isoDate() } })
    expect(api.get).toHaveBeenCalledWith('v1/attendance/lessons/40', expect.anything())
    expect(screen.getByRole('combobox', { name: /Μάθημα/ })).toHaveTextContent('16:00–16:45 Μαθηματικά')
    const rows = container.querySelectorAll('li.mv-roster__row')
    expect(rows).toHaveLength(2)
    expect(screen.getByText('Καταχωρίστηκαν: 0/2')).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Όλοι παρόντες' }))
    expect(screen.getByText('Καταχωρίστηκαν: 2/2')).toBeInTheDocument()
    const last = within(rows[1] as HTMLElement)
    expect(last.getByRole('checkbox', { name: 'Δικαιολογημένη' })).toBeDisabled()
    await user.click(last.getByRole('button', { name: 'Απών' }))
    expect(last.getByRole('checkbox', { name: 'Δικαιολογημένη' })).toBeEnabled()
    await user.click(last.getByRole('checkbox', { name: 'Δικαιολογημένη' }))

    await user.click(screen.getByRole('button', { name: 'Αποθήκευση παρουσιών' }))
    await waitFor(() => expect(successToast).toHaveBeenCalledWith('Οι παρουσίες αποθηκεύτηκαν'))
    expect(api.put).toHaveBeenCalledWith('v1/attendance/lessons/40', {
      held: true,
      entries: [
        { studentId: 1, status: 'PRESENT', justified: false, note: '' },
        { studentId: 2, status: 'ABSENT', justified: true, note: '' },
      ],
    })
  })

  it('records a lesson that was not held, without students', async () => {
    vi.mocked(api.put).mockResolvedValue({ data: { sessionId: 40, held: false, entries } })
    const { user } = await renderPage(<StaffAttendance />)
    await screen.findByText('Αλεξίου Άννα')
    await user.click(screen.getByRole('switch', { name: 'Το μάθημα έγινε' }))
    expect(screen.queryByText('Αλεξίου Άννα')).not.toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Αποθήκευση παρουσιών' }))
    await waitFor(() => expect(api.put).toHaveBeenCalledWith('v1/attendance/lessons/40', { held: false, entries: [] }))
  })

  it('shows the class totals per student', async () => {
    const { user } = await renderPage(<StaffAttendance />)
    await user.click(screen.getByRole('tab', { name: 'Σύνολα τμήματος' }))
    const anna = (await screen.findByText('Αλεξίου Άννα')).closest('tr')!
    expect(within(anna).getAllByRole('cell').map(cell => cell.textContent)).toEqual(['Αλεξίου Άννα', '1', '2', '1', '1'])
    expect(document.querySelectorAll('.mv-table tbody tr')).toHaveLength(2)
  })
})
