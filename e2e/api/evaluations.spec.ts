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

test('a private evaluation is invisible to the guardian until it is shared', async () => {
  const marker = `e2e ${Date.now()}`
  const evaluation = await api.teacher.json(api.teacher.post('evaluations', {
    studentId: seed.childId,
    lessonId: seed.lessonId,
    periodLabel: 'Α΄ τρίμηνο',
    content: `${marker}: Συνεπής, χρειάζεται εξάσκηση στη γεωμετρία.`,
    sharedWithGuardians: false,
  }), 201)
  expect(evaluation.departmentId).toBe(seed.departmentId) // derived from the student, not from the request

  const hidden = await api.guardian.json<any[]>(api.guardian.get('evaluations', { student: seed.childId }))
  expect(hidden.some(e => e.id === evaluation.id)).toBeFalsy()
  expect((await api.guardian.get(`evaluations/${evaluation.id}`)).status()).toBe(404)

  await api.teacher.json(api.teacher.put('evaluations', { ...evaluation, sharedWithGuardians: true }))

  const shared = await api.guardian.json<any[]>(api.guardian.get('evaluations', { student: seed.childId }))
  expect(shared.find(e => e.id === evaluation.id)?.content).toContain(marker)
  expect((await api.guardian.get(`evaluations/${evaluation.id}`)).status()).toBe(200)
})

test('guardians cannot read evaluations of other students', async () => {
  expect((await api.guardian.get('evaluations', { student: seed.otherStudentId })).status()).toBe(403)
  expect((await api.guardian.get('evaluations')).status()).toBe(403)
})

test('secretariat reads but does not write; guardians do not write', async () => {
  expect((await api.secretariat.get('evaluations', { department: seed.departmentId })).status()).toBe(200)
  const body = { studentId: seed.childId, periodLabel: 'x', content: 'x' }
  expect((await api.secretariat.post('evaluations', body)).status()).toBe(403)
  expect((await api.guardian.post('evaluations', body)).status()).toBe(403)
})

test('content and period are required', async () => {
  const empty = await api.teacher.post('evaluations', { studentId: seed.childId, periodLabel: 'Α΄ τρίμηνο', content: '' })
  expect(empty.status()).toBe(400)
  const tooLong = await api.teacher.post('evaluations', { studentId: seed.childId, periodLabel: 'Α΄ τρίμηνο', content: 'α'.repeat(4001) })
  expect(tooLong.status()).toBe(400)
  const noPeriod = await api.teacher.post('evaluations', { studentId: seed.childId, periodLabel: '', content: 'ok' })
  expect(noPeriod.status()).toBe(400)
})

test('only the author or center-wide staff can delete', async () => {
  const evaluation = await api.teacher.json(api.teacher.post('evaluations', {
    studentId: seed.childId, periodLabel: 'Β΄ τρίμηνο', content: 'To be deleted', sharedWithGuardians: false,
  }), 201)
  expect((await api.guardian.delete(`evaluations/${evaluation.id}`)).status()).toBe(403)
  expect((await api.admin.delete(`evaluations/${evaluation.id}`)).status()).toBe(200)
  expect((await api.teacher.get(`evaluations/${evaluation.id}`)).status()).toBe(404)
})
