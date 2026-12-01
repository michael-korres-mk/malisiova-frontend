import { beforeEach, describe, expect, it, vi } from 'vitest'
import { screen, waitFor } from '@testing-library/react'
import api from '@/lib/api'
import { session } from '@/lib/session'
import { successToast } from '@/lib/toast'
import { renderPage } from '@/test/render'
import { answerGets } from '@/test/mockApi'
import { GradeEdit, GradesList } from './StaffGrades'

vi.mock('@/lib/api', async importOriginal => ({
  ...(await importOriginal<object>()),
  default: { get: vi.fn(), post: vi.fn(), put: vi.fn(), delete: vi.fn() },
}))
vi.mock('@/lib/toast', () => ({ successToast: vi.fn(), errorToast: vi.fn(), toastApiError: vi.fn() }))

const lookups = {
  'structures/departments/list': [{ id: 5, title: 'Α1' }],
  'structures/departments/5/lessons': [{ id: 3, title: 'Μαθηματικά' }, { id: 4, title: 'Φυσική' }],
  'assessments/evaluation-type/list': [{ id: 'WRITTEN_TEST', title: 'WRITTEN_TEST' }, { id: 'ORAL_TEST', title: 'ORAL_TEST' }],
  'structures/students/list': [{ id: 1, firstName: 'Άννα', lastName: 'Αλεξίου' }, { id: 2, firstName: 'Βασίλης', lastName: 'Βασιλείου' }],
}

beforeEach(() => {
  vi.resetAllMocks()
  session.setState({ profile: { id: 1, userType: 'STAFF', students: [], authorities: [], school: { id: 9, title: 'Κέντρο' } } })
})

describe('tests list', () => {
  it('picks the only class, lists its tests newest first and links each to the editor', async () => {
    answerGets({
      ...lookups,
      'assessments/search': {
        content: [
          { id: 12, status: 'DRAFT', evaluationDate: '2026-10-10T09:00:00', evaluationType: 'WRITTEN_TEST', lesson: { id: 3, title: 'Μαθηματικά' } },
          { id: 11, status: 'COMPLETED', evaluationDate: '2026-10-01T09:00:00', evaluationType: 'ORAL_TEST', lesson: { id: 4, title: 'Φυσική' } },
        ],
        totalElements: 2,
      },
    })
    const { router } = await renderPage(<GradesList />, { path: '/staff/grades' })

    expect(await screen.findByText('Πρόχειρο')).toBeInTheDocument()
    expect(api.get).toHaveBeenCalledWith('assessments/search', { params: { department: 5, page: 0, size: 10, sort: 'evaluationDate,desc' } })
    expect(screen.getByText('Δημοσιευμένο')).toBeInTheDocument()
    // The class picked by itself is kept in the URL.
    expect(router.state.location.search).toEqual({ department: 5 })
    expect(screen.getByRole('link', { name: 'Συνέχεια' })).toHaveAttribute('href', '/staff/grades-edit/12?department=5')
    expect(screen.getByRole('link', { name: 'Προβολή' })).toHaveAttribute('href', '/staff/grades-edit/11?mode=view&department=5')
    expect(screen.getByRole('link', { name: 'Νέο διαγώνισμα' })).toHaveAttribute('href', '/staff/grades-edit?mode=new&department=5')
  })
})

describe('test editor', () => {
  it('refuses grades outside 0–20, then publishes the graded students', async () => {
    answerGets(lookups)
    vi.mocked(api.post).mockResolvedValueOnce({ data: { id: 20 } })
    const { user, router } = await renderPage(<GradeEdit search={{ mode: 'new', department: 5 }} />, { path: '/staff/grades-edit?mode=new&department=5' })

    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Νέο διαγώνισμα')
    const anna = await screen.findByRole('textbox', { name: 'Βαθμός (0–20) Αλεξίου Άννα' })
    await user.click(screen.getByRole('combobox', { name: /Μάθημα/ }))
    await user.click(screen.getByRole('option', { name: 'Φυσική' }))

    await user.type(anna, '22')
    expect(anna).toHaveAttribute('aria-invalid', 'true')
    await user.click(screen.getByRole('button', { name: 'Δημοσίευση στους γονείς' }))
    expect(screen.getByRole('alert')).toHaveTextContent('Διορθώστε τα επισημασμένα πεδία.')
    expect(api.post).not.toHaveBeenCalled()

    await user.clear(anna)
    await user.type(anna, '16,5')
    await user.click(screen.getByRole('button', { name: 'Δημοσίευση στους γονείς' }))

    await waitFor(() => expect(router.state.location.pathname).toBe('/staff/grades'))
    expect(router.state.location.search).toEqual({ department: 5 })
    expect(api.post).toHaveBeenCalledWith('assessments', expect.objectContaining({
      department: { id: 5 },
      lesson: { id: 4 },
      evaluationType: 'WRITTEN_TEST',
      complete: true,
      assessmentStudents: [{ student: { id: 1 }, grade: '16,5', comments: '', participation: true }],
    }))
    expect(successToast).toHaveBeenCalledWith('Οι βαθμοί δημοσιεύτηκαν στους γονείς')
  })

  it('needs at least one grade', async () => {
    answerGets(lookups)
    const { user } = await renderPage(<GradeEdit search={{ mode: 'new', department: 5 }} />)
    await screen.findByRole('textbox', { name: 'Βαθμός (0–20) Αλεξίου Άννα' })
    await user.type(screen.getByLabelText(/Περιγραφή/), 'Κεφάλαιο 1')
    await user.click(screen.getByRole('button', { name: 'Αποθήκευση ως πρόχειρο' }))
    expect(screen.getByText('Συμπληρώστε τουλάχιστον έναν βαθμό.')).toBeInTheDocument()
    expect(api.post).not.toHaveBeenCalled()
  })

  it('shows a published test read-only, with its PDF', async () => {
    answerGets({
      ...lookups,
      'assessments/11': {
        id: 11, status: 'COMPLETED', evaluationDate: '2026-10-01T09:00:00', evaluationType: 'ORAL_TEST', comments: '',
        lesson: { id: 4, title: 'Φυσική' }, department: { id: 5 }, document: { id: 8, title: 'paper.pdf' },
        assessmentStudents: [{ id: 1, grade: '17.5', comments: 'Μπράβο', student: { id: 2, title: 'Βασιλείου Βασίλης' } }],
      },
    })
    await renderPage(<GradeEdit id="11" search={{ department: 5 }} />)

    expect(await screen.findByText('17,5')).toBeInTheDocument()
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Δημοσιευμένο διαγώνισμα')
    expect(screen.getByRole('button', { name: 'Άνοιγμα PDF' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Δημοσίευση στους γονείς' })).not.toBeInTheDocument()
    expect(screen.queryByRole('textbox', { name: /Βαθμός/ })).not.toBeInTheDocument()
    expect(screen.getByLabelText(/Περιγραφή/)).toBeDisabled()
  })
})
