import { test, expect } from '@playwright/test'
import { Api, allRoles, discoverSeed } from '../support/api'
import { Role } from '../support/env'

let api: Record<Role, Api>
let seed: Awaited<ReturnType<typeof discoverSeed>>

test.describe.configure({ mode: 'serial' })

test.beforeAll(async () => {
  api = await allRoles()
  seed = await discoverSeed(api)
})

test.afterAll(async () => {
  await Promise.all(Object.values(api).map(a => a.dispose()))
})

// A few minutes ago, in the API's local-time format (tests may not be dated in the future).
const fewMinutesAgo = () => new Date(Date.now() - 5 * 60_000).toLocaleString('sv-SE', { timeZone: 'Europe/Athens' }).replace(' ', 'T')

const test_ = (lessonId: number, complete: boolean, grades: [number, string][]) => ({
  department: { id: seed.departmentId },
  lesson: { id: lessonId },
  evaluationType: 'WRITTEN_TEST',
  evaluationDate: fewMinutesAgo(),
  enabled: true,
  complete,
  comments: 'e2e',
  assessmentStudents: grades.map(([studentId, grade]) => ({ student: { id: studentId }, grade, participation: true })),
})

test('grades outside 0–20 are rejected with a clear message', async () => {
  for (const bad of ['25', '-1', 'δέκα', '12.555']) {
    const res = await api.teacher.post('assessments', test_(seed.lessonId, true, [[seed.childId, bad]]))
    expect(res.status(), bad).toBe(400)
    expect((await res.json()).message).toContain('0 έως 20')
  }
})

test('grades are normalised: "17,5" is stored as 17.5', async () => {
  const created = await api.teacher.json(
    api.teacher.post('assessments', test_(seed.lessonId, true, [[seed.childId, '17,5'], [seed.otherStudentId, '20']])),
    201,
  )
  const grades = Object.fromEntries(created.assessmentStudents.map((s: any) => [s.student.id, s.grade]))
  expect(grades[seed.childId]).toBe('17.5')
  expect(grades[seed.otherStudentId]).toBe('20')
})

test('students from another class cannot be graded on this class\'s test', async () => {
  const res = await api.teacher.post('assessments', test_(seed.lessonId, true, [[999999, '15']]))
  expect(res.status()).toBeGreaterThanOrEqual(400)
})

test('guardians see published grades of their own child only; drafts stay with staff', async () => {
  const draft = await api.teacher.json(api.teacher.post('assessments', test_(seed.secondLessonId, false, [[seed.childId, '9']])), 201)

  const staffView = await api.teacher.json(api.teacher.get(`assessments/student/${seed.childId}/grades`))
  expect(staffView.grades.some((g: any) => g.assessmentId === draft.id && g.status === 'DRAFT')).toBeTruthy()

  const guardianView = await api.guardian.json(api.guardian.get(`assessments/student/${seed.childId}/grades`))
  expect(guardianView.grades.length).toBeGreaterThan(0)
  expect(guardianView.grades.every((g: any) => g.status === 'COMPLETED')).toBeTruthy()
  expect(guardianView.grades.some((g: any) => g.assessmentId === draft.id)).toBeFalsy()
  expect(guardianView.averages.length).toBeGreaterThan(0)

  expect((await api.guardian.get(`assessments/${draft.id}`)).status()).toBe(404)
  expect((await api.guardian.get(`assessments/student/${seed.otherStudentId}/grades`)).status()).toBe(403)
})

test('per-lesson averages are computed from the numeric grades', async () => {
  const view = await api.teacher.json(api.teacher.get(`assessments/student/${seed.childId}/grades`))
  for (const average of view.averages) {
    const numbers = view.grades.filter((g: any) => g.lesson === average.lesson && g.grade != null).map((g: any) => Number(g.grade))
    const expected = numbers.reduce((s: number, n: number) => s + n, 0) / numbers.length
    expect(Number(average.average)).toBeCloseTo(expected, 2)
    expect(average.count).toBe(numbers.length)
  }
})

test('a test can carry a PDF of the paper; only real PDFs are accepted', async () => {
  const paper = { name: 'test-paper.pdf', mimeType: 'application/pdf', buffer: Buffer.from('%PDF-1.4 e2e test paper') }
  const file = await api.teacher.json(api.teacher.upload('files/upload', paper, { type: 'pdf' }))

  const draft = await api.teacher.json(
    api.teacher.post('assessments', { ...test_(seed.lessonId, false, [[seed.childId, '14']]), document: { id: file.id } }),
    201,
  )
  const saved = await api.teacher.json(api.teacher.get(`assessments/${draft.id}`))
  expect(saved.document).toMatchObject({ id: file.id, title: 'test-paper.pdf' })

  // Removing it on the next save of the draft
  await api.teacher.json(api.teacher.put('assessments', { ...test_(seed.lessonId, false, [[seed.childId, '14']]), id: draft.id, document: null }), 201)
  expect((await api.teacher.json(api.teacher.get(`assessments/${draft.id}`))).document).toBeNull()

  // Named .pdf but not a PDF: refused at upload
  const fake = { name: 'fake.pdf', mimeType: 'application/pdf', buffer: Buffer.from('not a pdf') }
  const refused = await api.teacher.upload('files/upload', fake, { type: 'pdf' })
  expect(refused.status()).toBe(400)
  expect((await refused.json()).message).toContain('PDF')

  // Another file type cannot be attached as the test's PDF
  const image = { name: 'photo.png', mimeType: 'image/png', buffer: Buffer.from([0x89, 0x50, 0x4e, 0x47]) }
  const png = await api.teacher.json(api.teacher.upload('files/upload', image, { type: 'png' }))
  const wrongType = await api.teacher.post('assessments', { ...test_(seed.lessonId, false, [[seed.childId, '14']]), document: { id: png.id } })
  expect(wrongType.status()).toBe(400)
})

test('secretariat lists the tests of any class; guardians cannot write grades', async () => {
  const list = await api.secretariat.json(api.secretariat.get('assessments/search', { department: seed.departmentId }))
  expect(list.totalElements).toBeGreaterThan(0)
  expect((await api.guardian.post('assessments', test_(seed.lessonId, true, [[seed.childId, '15']]))).status()).toBe(403)
})
