import { beforeEach, describe, expect, it, vi } from 'vitest'
import { screen, within } from '@testing-library/react'
import { session } from '@/lib/session'
import { renderPage } from '@/test/render'
import { answerGets } from '@/test/mockApi'
import { GuardianAttendance, GuardianEvaluations, GuardianGrades } from './GuardianPages'

vi.mock('@/lib/api', async importOriginal => ({ ...(await importOriginal<object>()), default: { get: vi.fn() } }))

beforeEach(() => {
  vi.resetAllMocks()
  session.setState({ student: { id: 7, firstName: 'Μαρία', lastName: 'Παπά' } })
})

describe('parent pages', () => {
  it('grades: averages per lesson above the published grades', async () => {
    answerGets({
      'assessments/student/7/grades': {
        grades: [{ assessmentId: 1, date: '2026-10-01', lesson: 'Μαθηματικά', evaluationType: 'WRITTEN_TEST', grade: '17.5', comments: 'Μπράβο' }],
        averages: [{ lesson: 'Μαθηματικά', average: '17.5', count: 1 }],
      },
    })
    await renderPage(<GuardianGrades />)
    expect(await screen.findByText('Μαθηματικά · μ.ό. 1 βαθμού')).toHaveClass('mv-stat__label')
    expect(screen.getByRole('heading', { name: 'Βαθμολογίες' })).toBeInTheDocument()
    expect(screen.getByText('Παπά Μαρία')).toBeInTheDocument()
    const row = screen.getByText('Μπράβο').closest('tr')!
    expect(within(row).getByText('Διαγώνισμα')).toBeInTheDocument()
    expect(within(row).getAllByText('17,5')[0]).toHaveClass('mv-status--info')
  })

  it('attendance: totals and the history with the weekday', async () => {
    answerGets({
      'v1/attendance/students/7': {
        totals: { absent: 2, unjustifiedAbsences: 1, justifiedAbsences: 1, late: 3 },
        records: [{ id: 1, date: '2026-10-05', lesson: 'Φυσική', status: 'ABSENT', justified: true, note: 'Ιατρός' }],
      },
    })
    await renderPage(<GuardianAttendance />)
    const late = (await screen.findByText('Καθυστερήσεις')).closest('.mv-stat')!
    expect(late).toHaveTextContent('3')
    expect(screen.getByText('Δευτέρα 05/10/2026')).toBeInTheDocument()
    expect(screen.getByText(/Απών · δικαιολογημένη/)).toHaveClass('mv-status--absent')
  })

  it('evaluations: one card per shared evaluation, or a note when there are none', async () => {
    answerGets({ evaluations: [{ id: 1, periodLabel: 'Α΄ τρίμηνο', lesson: 'Μαθηματικά', evaluationDate: '2026-10-01', author: 'Κ. Νίκου', content: 'Πολύ καλή πρόοδος' }] })
    const { unmount } = await renderPage(<GuardianEvaluations />)
    const card = (await screen.findByText('Πολύ καλή πρόοδος')).closest('article')!
    expect(within(card).getByRole('heading', { level: 2 })).toHaveTextContent('Α΄ τρίμηνο · Μαθηματικά')
    unmount()

    answerGets({ evaluations: [] })
    await renderPage(<GuardianEvaluations />)
    expect(await screen.findByText('Δεν έχουν κοινοποιηθεί ακόμη αξιολογήσεις.')).toBeInTheDocument()
  })
})
