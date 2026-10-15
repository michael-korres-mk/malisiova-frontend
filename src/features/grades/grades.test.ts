import { beforeEach, describe, expect, it, vi } from 'vitest'
import api from '@/lib/api'
import { GRADE_PATTERN, gradeClass, loadTest, testPayload, testToForm, validGrade, type TestDetails } from './grades'

vi.mock('@/lib/api', async importOriginal => ({ ...(await importOriginal<object>()), default: { get: vi.fn() } }))

describe('grade validation (0–20, comma or point, two decimals)', () => {
  it('accepts the scale', () => {
    for (const grade of ['0', '9', '10', '16,5', '16.5', '19,75', '20', '20,0', '20.00', ' 12 ']) {
      expect(GRADE_PATTERN.test(grade), grade).toBe(true)
    }
  })

  it('rejects anything else', () => {
    for (const grade of ['21', '20,5', '-1', '12.555', 'δέκα', '1,', ',5', '100']) {
      expect(GRADE_PATTERN.test(grade), grade).toBe(false)
    }
  })

  it('treats an empty grade as "not graded"', () => {
    expect(validGrade('')).toBe(true)
    expect(validGrade('   ')).toBe(true)
    expect(validGrade(undefined)).toBe(true)
    expect(validGrade('22')).toBe(false)
  })
})

describe('gradeClass', () => {
  it('colours fails, passes and excellent grades', () => {
    expect(gradeClass('9.5')).toBe('mv-status--danger')
    expect(gradeClass('15')).toBe('mv-status--info')
    expect(gradeClass('18')).toBe('mv-status--success')
    expect(gradeClass(null)).toBe('mv-status--neutral')
  })
})

const roster = [{ id: 1, title: 'Αλεξίου Άννα' }, { id: 2, title: 'Βασιλείου Βασίλης' }]
const draft: TestDetails = {
  id: 10, status: 'DRAFT', evaluationDate: '2026-10-01T09:00:00', evaluationType: 'WRITTEN_TEST', comments: 'Κεφ. 2',
  lesson: { id: 3, title: 'Μαθηματικά' }, department: { id: 5 }, document: { id: 8, title: 'paper.pdf' },
  assessmentStudents: [{ id: 100, grade: '17.5', comments: 'Μπράβο', student: { id: 2, title: 'Βασιλείου Βασίλης' } }],
}

describe('testToForm', () => {
  it('starts a new test with the whole class and no grades', () => {
    const form = testToForm(null, roster, 5)
    expect(form).toMatchObject({ department: 5, lesson: null, evaluationType: 'WRITTEN_TEST', document: null })
    expect(form.rows).toEqual([
      { studentId: 1, name: 'Αλεξίου Άννα', grade: '', comments: '' },
      { studentId: 2, name: 'Βασιλείου Βασίλης', grade: '', comments: '' },
    ])
  })

  it('lists the whole class for a draft, with the grades given so far', () => {
    const form = testToForm(draft, roster)
    expect(form).toMatchObject({ id: 10, status: 'DRAFT', department: 5, lesson: { id: 3, title: 'Μαθηματικά' }, evaluationDate: '2026-10-01T09:00' })
    expect(form.rows[0]).toMatchObject({ studentId: 1, grade: '' })
    expect(form.rows[1]).toMatchObject({ studentId: 2, grade: '17.5', comments: 'Μπράβο' })
  })

  it('lists only the graded students of a published test, in Greek notation', () => {
    const form = testToForm({ ...draft, status: 'COMPLETED' }, roster)
    expect(form.rows).toEqual([{ studentId: 2, name: 'Βασιλείου Βασίλης', grade: '17,5', comments: 'Μπράβο' }])
  })
})

describe('testPayload', () => {
  it('sends graded students only, trimmed, with the PDF and the publish flag', () => {
    const form = {
      ...testToForm(draft, roster),
      rows: [
        { studentId: 1, name: 'Αλεξίου Άννα', grade: ' 16,5 ', comments: '' },
        { studentId: 2, name: 'Βασιλείου Βασίλης', grade: '   ', comments: 'απών' },
      ],
    }
    expect(testPayload(form, true)).toEqual({
      id: 10,
      department: { id: 5 },
      lesson: { id: 3 },
      evaluationType: 'WRITTEN_TEST',
      evaluationDate: '2026-10-01T09:00:00',
      comments: 'Κεφ. 2',
      document: { id: 8 },
      enabled: true,
      complete: true,
      assessmentStudents: [{ student: { id: 1 }, grade: '16,5', comments: '', participation: true }],
    })
    expect(testPayload({ ...form, document: null }).complete).toBe(false)
    expect(testPayload({ ...form, document: null }).document).toBeNull()
  })
})

describe('loadTest', () => {
  beforeEach(() => vi.mocked(api.get).mockReset())

  it('builds a new test from the class roster', async () => {
    vi.mocked(api.get).mockResolvedValueOnce({ data: [{ id: 2, firstName: 'Βασίλης', lastName: 'Βασιλείου' }, { id: 1, firstName: 'Άννα', lastName: 'Αλεξίου' }] })
    const form = await loadTest(undefined, 5)
    expect(api.get).toHaveBeenCalledWith('structures/students/list', { params: { department: 5 } })
    expect(form.rows.map((row: { name: string }) => row.name)).toEqual(['Αλεξίου Άννα', 'Βασιλείου Βασίλης'])
  })

  it('merges a draft with the roster of its class', async () => {
    vi.mocked(api.get)
      .mockResolvedValueOnce({ data: draft })
      .mockResolvedValueOnce({ data: [{ id: 1, firstName: 'Άννα', lastName: 'Αλεξίου' }, { id: 2, firstName: 'Βασίλης', lastName: 'Βασιλείου' }] })
    const form = await loadTest('10', undefined)
    expect(api.get).toHaveBeenNthCalledWith(1, 'assessments/10')
    expect(api.get).toHaveBeenNthCalledWith(2, 'structures/students/list', { params: { department: 5 } })
    expect(form.rows).toHaveLength(2)
  })

  it('needs no roster for a published test', async () => {
    vi.mocked(api.get).mockResolvedValueOnce({ data: { ...draft, status: 'COMPLETED' } })
    const form = await loadTest('10', 5)
    expect(api.get).toHaveBeenCalledTimes(1)
    expect(form.rows).toHaveLength(1)
  })
})
