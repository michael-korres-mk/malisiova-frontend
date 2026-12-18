import { beforeEach, describe, expect, it, vi } from 'vitest'
import { screen, waitFor, within } from '@testing-library/react'
import api from '@/lib/api'
import { session } from '@/lib/session'
import { renderPage } from '@/test/render'
import TimetableSheet from './TimetableSheet'
import { cellsOf } from './sheetCells'

vi.mock('@/lib/api', async importOriginal => ({
  ...(await importOriginal<object>()),
  default: { get: vi.fn(), post: vi.fn(), put: vi.fn(), delete: vi.fn() },
}))

const ref = (id: number, title: string) => ({ id, title, enabled: true })
const hour = (number: number, startTime: string, endTime: string) => ({ number, startTime, endTime, warnings: [] })
const line = (slotId: number, dayOfWeek: string, firstHour: number | null, lastHour: number | null, overrides: object = {}) => ({
  slotId, dayOfWeek, firstHour, lastHour, startTime: '17:00', endTime: '18:40', group: ref(3, 'Α1 Λυκείου'), groupCode: 'α1',
  lesson: ref(5, 'Μαθηματικά'), teacher: ref(4, 'Παπαδόπουλος'), room: ref(1, 'Αίθουσα 1'), ...overrides,
})
const sheet = (perspective = 'TEACHER') => ({
  hourSet: ref(2, 'Απογευματινό'), date: '2027-01-12', perspective, days: ['MONDAY', 'TUESDAY'],
  hours: [hour(1, '15:15', '16:00'), hour(2, '16:05', '16:50'), hour(3, '17:00', '17:45'), hour(4, '17:55', '18:40')],
  rows: [{ ref: ref(4, 'Παπαδόπουλος'), lines: [line(11, 'TUESDAY', 3, 4), line(12, 'MONDAY', 1, 1, { groupCode: null, group: ref(6, 'Χημεία Β') })] }],
  offHours: [line(13, 'SATURDAY', null, null, { startTime: '10:00', endTime: '11:00' })],
})

describe('timetable sheet', () => {
  beforeEach(() => {
    vi.mocked(api.get).mockReset()
    session.setState({ profile: { id: 1, userType: 'STAFF', students: [], school: { id: 9, title: 'Κέντρο' },
      authorities: [{ authority: 'program_view' }] } } as never)
  })

  it('spans doubles over their hours and lets clashing lessons share a cell', () => {
    const lines = [line(1, 'MONDAY', 3, 4), line(2, 'MONDAY', 4, 5)] as never
    expect(cellsOf(lines, [1, 2, 3, 4, 5, 6]).map(cell => [cell.hour, cell.span, cell.lines.length]))
      .toEqual([[1, 1, 0], [2, 1, 0], [3, 3, 2], [6, 1, 0]])
  })

  it('shows teachers by days and hours with group codes, the lessons off the hours, and asks again by group', async () => {
    vi.mocked(api.get).mockImplementation((path, config) => Promise.resolve({ data: path === 'v1/program/hour-sets' ? []
      : sheet((config as { params: { perspective: string } }).params.perspective) }))
    const { user } = await renderPage(<TimetableSheet />, { path: '/admin/program-sheet' })
    const grid = await screen.findByRole('table', { name: 'Ωρολόγιο πρόγραμμα' })
    expect(api.get).toHaveBeenCalledWith('v1/program/sheet', expect.objectContaining({ params: expect.objectContaining({ perspective: 'TEACHER' }) }))
    const row = within(grid).getByRole('row', { name: /Παπαδόπουλος/ })
    const double = within(row).getByText('α1').closest('td')!
    expect(double).toHaveAttribute('colspan', '2')
    expect(within(row).getByText('Χημεία Β')).toBeInTheDocument()
    expect(within(screen.getByRole('list', { name: 'Εκτός ωρών' })).getByText(/10:00–11:00/)).toBeInTheDocument()
    await user.click(screen.getByLabelText('Γραμμές'))
    await user.click(await screen.findByRole('option', { name: 'Ανά τμήμα' }))
    await waitFor(() => expect(api.get).toHaveBeenCalledWith('v1/program/sheet',
      expect.objectContaining({ params: expect.objectContaining({ perspective: 'GROUP' }) })))
  })
})
