import { test, expect } from '@playwright/test'
import { Api, allRoles, discoverSeed } from '../support/api'
import { Role } from '../support/env'

let api: Record<Role, Api>
let seed: Awaited<ReturnType<typeof discoverSeed>>

const pdf = () => ({ name: 'notes.pdf', mimeType: 'application/pdf', buffer: Buffer.from('%PDF-1.4 e2e test') })

test.beforeAll(async () => {
  api = await allRoles()
  seed = await discoverSeed(api)
})

test.afterAll(async () => {
  await Promise.all(Object.values(api).map(a => a.dispose()))
})

test('a file not linked to the guardian\'s child is invisible to the guardian', async () => {
  const file = await api.teacher.json(api.teacher.upload('files/upload', pdf(), { type: 'pdf' }))

  for (const role of ['admin', 'secretariat', 'teacher'] as Role[]) {
    expect((await api[role].get(`files/${file.id}`)).status(), role).toBe(200)
  }
  // 404, not 403: the guardian cannot even confirm the file exists.
  expect((await api.guardian.get(`files/${file.id}`)).status()).toBe(404)
})

test('a file about the guardian\'s own child is visible to the guardian', async () => {
  const file = await api.teacher.json(api.teacher.upload('files/upload', pdf(), { type: 'pdf', student: String(seed.childId) }))
  expect((await api.guardian.get(`files/${file.id}`)).status()).toBe(200)
})

test('only the uploader (or the principal) can delete a file', async () => {
  const file = await api.teacher.json(api.teacher.upload('files/upload', pdf(), { type: 'pdf' }))
  expect((await api.guardian.delete(`files/${file.id}`)).status()).toBe(403)
  expect((await api.teacher.delete(`files/${file.id}`)).status()).toBe(200)
  expect((await api.teacher.get(`files/${file.id}`)).status()).toBe(404)
})
