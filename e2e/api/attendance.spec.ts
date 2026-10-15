import { test, expect } from '@playwright/test'
import { Api, allRoles, discoverSeed } from '../support/api'
import { Role, isoDate } from '../support/env'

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

const sheetPath = (lessonId: number, date: string) =>
  `attendance/sheet?department=${seed.departmentId}&lesson=${lessonId}&date=${date}`

test('the sheet lists every student of the class', async () => {
  const sheet = await api.teacher.json(api.teacher.get(sheetPath(seed.lessonId, isoDate())))
  expect(sheet.entries.map((e: any) => e.studentId).sort()).toEqual([...seed.classStudentIds].sort())
})

test('saving records the statuses; justified only applies to absences and lateness', async () => {
  const [a, b, c, d] = seed.classStudentIds
  const entries = [
    { studentId: a, status: 'PRESENT', justified: true },
    { studentId: b, status: 'ABSENT', justified: false, note: 'Χωρίς ενημέρωση' },
    { studentId: c, status: 'LATE', justified: true },
    ...(d ? [{ studentId: d, status: 'ABSENT', justified: true, note: 'Ιατρική βεβαίωση' }] : []),
  ]
  const saved = await api.teacher.json(api.teacher.put('attendance/sheet', {
    departmentId: seed.departmentId, lessonId: seed.lessonId, date: isoDate(), entries,
  }))
  const byStudent = Object.fromEntries(saved.entries.map((e: any) => [e.studentId, e]))
  expect(byStudent[a]).toMatchObject({ status: 'PRESENT', justified: false })
  expect(byStudent[b]).toMatchObject({ status: 'ABSENT', justified: false, note: 'Χωρίς ενημέρωση' })
  expect(byStudent[c]).toMatchObject({ status: 'LATE', justified: true })
})

test('saving the same lesson again updates instead of duplicating', async () => {
  const historyBefore = await api.teacher.json(api.teacher.get(`attendance/student/${seed.childId}`))
  await api.teacher.json(api.teacher.put('attendance/sheet', {
    departmentId: seed.departmentId, lessonId: seed.lessonId, date: isoDate(),
    entries: [{ studentId: seed.childId, status: 'LATE' }],
  }))
  const historyAfter = await api.teacher.json(api.teacher.get(`attendance/student/${seed.childId}`))
  expect(historyAfter.records.length).toBe(historyBefore.records.length)
  const today = historyAfter.records.filter((r: any) => r.date === isoDate())
  expect(today.some((r: any) => r.status === 'LATE')).toBeTruthy()
})

test('future dates and missing statuses are rejected', async () => {
  const future = await api.teacher.put('attendance/sheet', {
    departmentId: seed.departmentId, lessonId: seed.lessonId, date: isoDate(1),
    entries: [{ studentId: seed.childId, status: 'PRESENT' }],
  })
  expect(future.status()).toBe(400)
  expect((await future.json()).message).toContain('μελλοντική')

  const noStatus = await api.teacher.put('attendance/sheet', {
    departmentId: seed.departmentId, lessonId: seed.lessonId, date: isoDate(),
    entries: [{ studentId: seed.childId }],
  })
  expect(noStatus.status()).toBe(400)
})

test('students outside the class cannot be put on its sheet', async () => {
  const res = await api.teacher.put('attendance/sheet', {
    departmentId: seed.departmentId, lessonId: seed.lessonId, date: isoDate(),
    entries: [{ studentId: 999999, status: 'PRESENT' }],
  })
  expect(res.status()).toBeGreaterThanOrEqual(400)
})

test('secretariat has center-wide access; guardians cannot open class sheets', async () => {
  expect((await api.secretariat.get(sheetPath(seed.lessonId, isoDate()))).status()).toBe(200)
  expect((await api.guardian.get(sheetPath(seed.lessonId, isoDate()))).status()).toBe(403)
  const guardianSave = await api.guardian.put('attendance/sheet', {
    departmentId: seed.departmentId, lessonId: seed.lessonId, date: isoDate(),
    entries: [{ studentId: seed.childId, status: 'PRESENT' }],
  })
  expect(guardianSave.status()).toBe(403) // no attendance_edit right
})

test('a guardian sees the history and totals of their own child only', async () => {
  const history = await api.guardian.json(api.guardian.get(`attendance/student/${seed.childId}`))
  expect(history.studentId).toBe(seed.childId)
  expect(history.records.length).toBeGreaterThan(0)
  const t = history.totals
  expect(t.absent).toBe(t.justifiedAbsences + t.unjustifiedAbsences)

  expect((await api.guardian.get(`attendance/student/${seed.otherStudentId}`)).status()).toBe(403)
})

test('class summary gives totals per student', async () => {
  const summary = await api.teacher.json<any[]>(api.teacher.get(`attendance/department/${seed.departmentId}/summary`))
  expect(summary.map(s => s.studentId).sort()).toEqual([...seed.classStudentIds].sort())
  expect(summary.every(s => s.totals.absent === s.totals.justifiedAbsences + s.totals.unjustifiedAbsences)).toBeTruthy()
})
