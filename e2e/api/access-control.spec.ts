import { test, expect } from '@playwright/test'
import { Api, allRoles, discoverSeed } from '../support/api'
import { Role } from '../support/env'

/**
 * Authentication and role/record-level authorization.
 * Forbidden actions (missing rights, or records outside the user's scope) answer 403; unknown records 404.
 */
let api: Record<Role, Api>
let anonymous: Api
let seed: Awaited<ReturnType<typeof discoverSeed>>

test.beforeAll(async () => {
  api = await allRoles()
  anonymous = await Api.as('anonymous')
  seed = await discoverSeed(api)
})

test.afterAll(async () => {
  await Promise.all([...Object.values(api), anonymous].map(a => a.dispose()))
})

test('health is public, everything else needs a token', async () => {
  expect((await anonymous.get('health')).status()).toBe(200)
  for (const path of ['users/profile', 'structures/schools/list', 'attendance/student/1', 'evaluations']) {
    expect((await anonymous.get(path)).status(), path).toBe(401)
  }
})

test('every role gets its own profile, linked to the Keycloak identity', async () => {
  const expected: Record<Role, string> = { admin: 'STAFF', secretariat: 'STAFF', teacher: 'STAFF', guardian: 'GUARDIAN' }
  for (const [role, client] of Object.entries(api) as [Role, Api][]) {
    const profile = await client.json(client.get('users/profile'))
    expect(profile.username).toBe(role)
    expect(profile.userType).toBe(expected[role])
  }
})

const matrix: { path: string; allowed: Role[]; denied: Record<string, number> }[] = [
  { path: 'users/search', allowed: ['admin', 'secretariat'], denied: { teacher: 403, guardian: 403 } },
  { path: 'users/list', allowed: ['admin', 'secretariat'], denied: { teacher: 403, guardian: 403 } },
  { path: 'roles/list', allowed: ['admin', 'secretariat'], denied: { teacher: 403, guardian: 403 } },
  { path: 'roles/search', allowed: ['admin', 'secretariat'], denied: { teacher: 403, guardian: 403 } },
  { path: 'main-parameters/search', allowed: ['admin'], denied: { secretariat: 403, teacher: 403, guardian: 403 } },
  { path: 'main-parameters/list', allowed: ['admin'], denied: { secretariat: 403, teacher: 403, guardian: 403 } },
  { path: 'school-years/search', allowed: ['admin'], denied: { secretariat: 403, teacher: 403, guardian: 403 } },
  { path: 'notifications/search', allowed: ['admin', 'secretariat', 'teacher', 'guardian'], denied: {} },
]

for (const { path, allowed, denied } of matrix) {
  test(`role matrix: ${path}`, async () => {
    for (const role of allowed) {
      expect((await api[role].get(path)).status(), `${role} → ${path}`).toBe(200)
    }
    for (const [role, status] of Object.entries(denied)) {
      expect((await api[role as Role].get(path)).status(), `${role} → ${path}`).toBe(status)
    }
  })
}

test('class rosters are for staff with access to the class only', async () => {
  const path = `structures/students/list?department=${seed.departmentId}`
  expect((await api.admin.get(path)).status()).toBe(200)
  expect((await api.secretariat.get(path)).status()).toBe(200) // center-wide access
  expect((await api.teacher.get(path)).status()).toBe(200)
  expect((await api.guardian.get(path)).status()).toBe(403)
})

test('a guardian sees teachers and lessons of their own child only', async () => {
  expect((await api.guardian.get(`structures/teachers/list?student=${seed.childId}`)).status()).toBe(200)
  expect((await api.guardian.get(`structures/lessons/list?student=${seed.childId}`)).status()).toBe(200)
  expect((await api.guardian.get(`structures/teachers/list?student=${seed.otherStudentId}`)).status()).toBe(403)
})

test('errors are problem details, in the language asked for', async () => {
  const path = `attendance/student/${seed.otherStudentId}`
  const greek = await api.guardian.get(path, undefined, { 'Accept-Language': 'el' })
  expect(greek.status()).toBe(403)
  const el = await greek.json()
  expect(el).toMatchObject({ status: 403 })
  expect(typeof el.code).toBe('string')
  expect(el.detail ?? el.message).toMatch(/[Α-Ωα-ω]/)

  const english = await (await api.guardian.get(path, undefined, { 'Accept-Language': 'en' })).json()
  expect(english.code).toBe(el.code)
  expect(english.detail ?? english.message).not.toBe(el.detail ?? el.message)
})

test('self-service profile update cannot escalate privileges', async () => {
  const before = await api.guardian.json(api.guardian.get('users/profile'))
  const res = await api.guardian.put('users/profile', {
    email: before.email,
    mobile: '6900000000',
    userType: 'STAFF',
    enabled: true,
    userRoles: [{ role: { id: 1 } }],
  })
  expect(res.status()).toBe(200)

  const after = await api.guardian.json(api.guardian.get('users/profile'))
  expect(after.mobile).toBe('6900000000')
  expect(after.userType).toBe('GUARDIAN')
  expect(after.userRoles.map((r: any) => r.role.code)).toEqual(before.userRoles.map((r: any) => r.role.code))
  // Still unable to use staff endpoints.
  expect((await api.guardian.get('users/list')).status()).toBe(403)
})

test('notifications cannot be created or deleted through the API', async () => {
  expect((await api.admin.post('notifications', { title: 'x', kind: 'MEMBER_ADD' })).status()).toBeGreaterThanOrEqual(400)
  expect((await api.admin.delete('notifications/1')).status()).toBeGreaterThanOrEqual(400)
})

test('the cache-eviction endpoint and static uploads are gone', async () => {
  expect((await anonymous.get('health/evictcacheimmediate')).status()).not.toBe(200)
  expect((await api.admin.get('uploads/')).status()).toBe(404)
})
