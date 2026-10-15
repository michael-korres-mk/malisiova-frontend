import { test, expect } from '@playwright/test'
import { Api, allRoles, discoverSeed } from '../support/api'
import { Role } from '../support/env'

/**
 * A teacher works only with the classes and lessons they teach (dev seed: "teacher" teaches Mathematics and
 * Physics in Α1; English in Α1 and the whole of Α2 belong to "teacher2"). The principal (admin) sees everything.
 */
let api: Record<Role, Api>
let seed: Awaited<ReturnType<typeof discoverSeed>>
let schoolId: number

test.describe.configure({ mode: 'serial' })

test.beforeAll(async () => {
  api = await allRoles()
  seed = await discoverSeed(api)
  schoolId = (await api.teacher.json(api.teacher.get('users/profile'))).school.id
})

test.afterAll(async () => {
  await Promise.all(Object.values(api).map(a => a.dispose()))
})

const titles = (rows: { title: string }[]) => [...new Set(rows.map(row => row.title))].sort()

async function departmentByTitle(title: string): Promise<number> {
  const all = await api.admin.json<{ id: number; title: string }[]>(api.admin.get('structures/departments/list', { school: schoolId }))
  return all.find(d => d.title === title)!.id
}

test('a teacher is offered only their own classes; the principal sees all', async () => {
  const mine = await api.teacher.json(api.teacher.get('structures/departments/list', { school: schoolId }))
  expect(titles(mine)).toEqual(['Α1'])

  const all = await api.admin.json(api.admin.get('structures/departments/list', { school: schoolId }))
  expect(titles(all)).toEqual(['Α1', 'Α2'])
})

test('a teacher is offered only the lessons they teach in the class', async () => {
  const mine = await api.teacher.json(api.teacher.get(`structures/departments/${seed.departmentId}/lessons`))
  expect(titles(mine)).toEqual(['Μαθηματικά', 'Φυσική'])

  const all = await api.admin.json(api.admin.get(`structures/departments/${seed.departmentId}/lessons`))
  expect(titles(all)).toEqual(['Αγγλικά', 'Μαθηματικά', 'Φυσική'])
})

test('students of another teacher\'s class are not available to the teacher', async () => {
  const a2 = await departmentByTitle('Α2')
  expect((await api.teacher.get('structures/students/list', { department: a2 })).status()).toBe(403)
  const students = await api.admin.json<unknown[]>(api.admin.get('structures/students/list', { department: a2 }))
  expect(students.length).toBe(3)
})

test('grades and attendance for a lesson the teacher does not teach are refused', async () => {
  const lessons = await api.admin.json<{ id: number; title: string }[]>(api.admin.get(`structures/departments/${seed.departmentId}/lessons`))
  const english = lessons.find(l => l.title === 'Αγγλικά')!.id
  const fewMinutesAgo = new Date(Date.now() - 5 * 60_000).toLocaleString('sv-SE', { timeZone: 'Europe/Athens' }).replace(' ', 'T')

  const grades = await api.teacher.post('assessments', {
    department: { id: seed.departmentId }, lesson: { id: english }, evaluationType: 'WRITTEN_TEST', evaluationDate: fewMinutesAgo,
    enabled: true, complete: false, assessmentStudents: [{ student: { id: seed.childId }, grade: '15', participation: true }],
  })
  expect(grades.status()).toBe(403)

  const today = fewMinutesAgo.slice(0, 10)
  const sheet = await api.teacher.get('attendance/sheet', { department: seed.departmentId, lesson: english, date: today })
  expect(sheet.status()).toBe(403)

  const evaluation = await api.teacher.post('evaluations', {
    studentId: seed.childId, lessonId: english, periodLabel: 'Α΄ τρίμηνο', content: 'e2e', sharedWithGuardians: false,
  })
  expect(evaluation.status()).toBe(403)
})

test('a colleague\'s tests are hidden from the teacher (list, details and student grades)', async () => {
  const lessons = await api.admin.json<{ id: number; title: string }[]>(api.admin.get(`structures/departments/${seed.departmentId}/lessons`))
  const english = lessons.find(l => l.title === 'Αγγλικά')!.id
  const fewMinutesAgo = new Date(Date.now() - 5 * 60_000).toLocaleString('sv-SE', { timeZone: 'Europe/Athens' }).replace(' ', 'T')

  // The principal records an English test in Α1 (English is taught there by teacher2).
  const englishTest = await api.admin.json(api.admin.post('assessments', {
    department: { id: seed.departmentId }, lesson: { id: english }, evaluationType: 'WRITTEN_TEST', evaluationDate: fewMinutesAgo,
    enabled: true, complete: true, comments: 'e2e english', assessmentStudents: [{ student: { id: seed.childId }, grade: '18', participation: true }],
  }), 201)

  const teacherList = await api.teacher.json(api.teacher.get('assessments/search', { department: seed.departmentId, size: 100, sort: 'evaluationDate,desc' }))
  expect(teacherList.content.some((t: any) => t.id === englishTest.id)).toBeFalsy()
  expect(teacherList.content.every((t: any) => ['Μαθηματικά', 'Φυσική'].includes(t.lesson.title))).toBeTruthy()
  expect((await api.teacher.get(`assessments/${englishTest.id}`)).status()).toBe(404)

  const teacherGrades = await api.teacher.json(api.teacher.get(`assessments/student/${seed.childId}/grades`))
  expect(teacherGrades.grades.some((g: any) => g.assessmentId === englishTest.id)).toBeFalsy()

  // The principal and the child's guardian still see it.
  const adminList = await api.admin.json(api.admin.get('assessments/search', { department: seed.departmentId, size: 100, sort: 'evaluationDate,desc' }))
  expect(adminList.content.some((t: any) => t.id === englishTest.id)).toBeTruthy()
  const guardianGrades = await api.guardian.json(api.guardian.get(`assessments/student/${seed.childId}/grades`))
  expect(guardianGrades.grades.some((g: any) => g.assessmentId === englishTest.id)).toBeTruthy()
})

test('evaluations can be read one page at a time, newest first', async () => {
  for (let i = 0; i < 3; i++) {
    await api.teacher.json(api.teacher.post('evaluations', {
      studentId: seed.otherStudentId, periodLabel: `Σελίδα ${i}`, content: `e2e paging ${i}`, sharedWithGuardians: false,
    }), 201)
  }
  const first = await api.teacher.json(api.teacher.get('evaluations/search', { student: seed.otherStudentId, page: 0, size: 2 }))
  expect(first.content).toHaveLength(2)
  expect(first.totalElements).toBeGreaterThanOrEqual(3)
  expect(first.totalPages).toBe(Math.ceil(first.totalElements / 2))

  const second = await api.teacher.json(api.teacher.get('evaluations/search', { student: seed.otherStudentId, page: 1, size: 2 }))
  const firstIds = first.content.map((e: any) => e.id)
  expect(second.content.every((e: any) => !firstIds.includes(e.id))).toBeTruthy()
  // Newest first across pages
  expect(Math.min(...firstIds)).toBeGreaterThan(Math.max(...second.content.map((e: any) => e.id)))
})
