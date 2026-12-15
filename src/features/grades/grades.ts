import api from '@/lib/api'
import { apiDateTime, formatGrade, isoDateTimeLocal } from '@/lib/format'
import type { UploadedFile } from '@/lib/files'
import type { RecordData, Option } from '@/components/records/types'
import { rosterOptions } from '@/features/organization/groupOptions'
import type { EnrollmentView } from '@/features/organization/types'

/** A grade on the 0–20 scale, with up to two decimals and a comma or a point ("16,5", "20", "7.25"). */
export const GRADE_PATTERN = /^\s*(20([.,]0{1,2})?|1?\d([.,]\d{1,2})?)\s*$/

/** Empty means "not graded" and is valid. */
export const validGrade = (value: string | null | undefined) => !value || !value.trim() || GRADE_PATTERN.test(value)

export type TestStatus = 'DRAFT' | 'COMPLETED'

export interface TestDetails {
  id: number
  status: TestStatus
  evaluationDate: string
  evaluationType: string
  comments?: string
  lesson?: { id: number; title: string }
  department?: { id: number; title?: string }
  document?: UploadedFile | null
  assessmentStudents: { id: number; grade: string | null; comments?: string; student: { id: number; title: string } }[]
}

export interface GradeRow {
  studentId: number
  name: string
  grade: string
  comments: string
}

/**
 * A test as form state: a draft (or a new test) lists the whole class, so missing grades can be filled in;
 * a published test lists the grades it holds.
 */
export function testToForm(test: TestDetails | null, roster: Option[], department?: number): RecordData {
  const rowOf = (studentId: number, name: string, graded?: TestDetails['assessmentStudents'][number]): GradeRow =>
    ({ studentId, name, grade: graded?.grade ?? '', comments: graded?.comments ?? '' })
  if (!test) {
    return {
      department, lesson: null, evaluationType: 'WRITTEN_TEST', evaluationDate: isoDateTimeLocal(), comments: '', document: null,
      rows: roster.map(student => rowOf(Number(student.id), student.title)),
    }
  }
  const byStudent = new Map(test.assessmentStudents.map(row => [row.student.id, row]))
  const rows = test.status === 'COMPLETED'
    // Published grades read in the Greek notation (decimal comma).
    ? test.assessmentStudents.map(row => ({ ...rowOf(row.student.id, row.student.title, row), grade: formatGrade(row.grade) }))
    : roster.map(student => rowOf(Number(student.id), student.title, byStudent.get(Number(student.id))))
  return {
    id: test.id,
    status: test.status,
    department: department ?? test.department?.id,
    lesson: test.lesson ? { id: test.lesson.id, title: test.lesson.title } : null,
    evaluationType: test.evaluationType,
    evaluationDate: isoDateTimeLocal(test.evaluationDate),
    comments: test.comments || '',
    document: test.document || null,
    rows,
  }
}

/** Loads a test (when there is an id) and the class roster its form is built from. */
export async function loadTest(id: string | undefined, department: number | undefined): Promise<RecordData> {
  const test = id ? (await api.get<TestDetails>(`assessments/${id}`)).data : null
  const departmentId = department ?? test?.department?.id
  if (test?.status === 'COMPLETED' || !departmentId) return testToForm(test, [], departmentId)
  // The group's roster on the day of the test (today for a new one).
  const on = test?.evaluationDate ? String(test.evaluationDate).slice(0, 10) : undefined
  const roster = (await api.get<EnrollmentView[]>(`v1/groups/${departmentId}/students`, { params: on ? { on } : undefined })).data
  return testToForm(test, rosterOptions(roster), departmentId)
}

/** Form state → request body. Students without a grade are left out; `complete` publishes to parents. */
export function testPayload(form: RecordData, complete = false): RecordData {
  return {
    id: form.id,
    department: { id: form.department },
    lesson: { id: form.lesson?.id },
    evaluationType: form.evaluationType,
    evaluationDate: apiDateTime(form.evaluationDate),
    comments: form.comments,
    document: form.document ? { id: form.document.id } : null,
    enabled: true,
    complete,
    assessmentStudents: (form.rows as GradeRow[])
      .filter(row => row.grade.trim())
      .map(row => ({ student: { id: row.studentId }, grade: row.grade.trim(), comments: row.comments, participation: true })),
  }
}

/** 0–20 scale: below 10 fails, 18+ excellent. Color is always paired with the number itself. */
export function gradeClass(value: unknown) {
  const grade = Number(value)
  if (value == null || value === '' || Number.isNaN(grade)) return 'mv-status--neutral'
  if (grade < 10) return 'mv-status--danger'
  if (grade >= 18) return 'mv-status--success'
  return 'mv-status--info'
}
