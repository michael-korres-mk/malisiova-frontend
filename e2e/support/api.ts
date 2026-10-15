import { request, APIRequestContext, APIResponse, expect } from '@playwright/test'
import { API_URL, KEYCLOAK_URL, REALM, ROLES, Role, passwordFor } from './env'

/**
 * Calls the API as a given user, with a real access token from Keycloak
 * (dev-only password-grant client "malisiova-dev-cli").
 */
export class Api {
  private constructor(private readonly ctx: APIRequestContext, readonly role: Role | 'anonymous') {}

  static async as(role: Role | 'anonymous'): Promise<Api> {
    const headers: Record<string, string> = {}
    if (role !== 'anonymous') {
      headers.Authorization = `Bearer ${await accessToken(role)}`
    }
    return new Api(await request.newContext({ baseURL: API_URL, extraHTTPHeaders: headers }), role)
  }

  get(path: string, params?: Record<string, string | number>, headers?: Record<string, string>) {
    return this.ctx.get(path, { params, headers })
  }

  post(path: string, data: unknown) {
    return this.ctx.post(path, { data })
  }

  put(path: string, data: unknown) {
    return this.ctx.put(path, { data })
  }

  delete(path: string) {
    return this.ctx.delete(path)
  }

  upload(path: string, file: { name: string; mimeType: string; buffer: Buffer }, fields: Record<string, string> = {}) {
    return this.ctx.post(path, { multipart: { file, ...fields } })
  }

  async json<T = any>(response: Promise<APIResponse> | APIResponse, status = 200): Promise<T> {
    const res = await response
    expect(res.status(), `${this.role}: ${res.url()} → ${await res.text()}`).toBe(status)
    return res.json() as Promise<T>
  }

  dispose() {
    return this.ctx.dispose()
  }
}

const tokens = new Map<Role, string>()

export async function accessToken(role: Role): Promise<string> {
  if (!tokens.has(role)) {
    const ctx = await request.newContext()
    const res = await ctx.post(`${KEYCLOAK_URL}/realms/${REALM}/protocol/openid-connect/token`, {
      form: { grant_type: 'password', client_id: 'malisiova-dev-cli', username: role, password: passwordFor(role) },
    })
    expect(res.ok(), `token for ${role}: ${await res.text()}`).toBeTruthy()
    tokens.set(role, (await res.json()).access_token)
    await ctx.dispose()
  }
  return tokens.get(role)!
}

export async function allRoles(): Promise<Record<Role, Api>> {
  const entries = await Promise.all(ROLES.map(async role => [role, await Api.as(role)] as const))
  return Object.fromEntries(entries) as Record<Role, Api>
}

/**
 * The dev seed data the tests rely on, discovered through the API instead of hard-coded ids:
 * the guardian's child, that child's class, its lessons and another student of the same class.
 */
export async function discoverSeed(api: Record<Role, Api>) {
  const profile = await api.guardian.json(api.guardian.get('users/profile'))
  const child = profile.students?.[0]
  expect(child, 'the dev guardian has a linked student').toBeTruthy()
  const departmentId: number = child.department.id

  const lessons = await api.teacher.json<{ id: number; title: string }[]>(api.teacher.get(`structures/departments/${departmentId}/lessons`))
  expect(lessons.length, 'the class has lessons').toBeGreaterThan(1)

  const classmates = await api.teacher.json<{ id: number }[]>(api.teacher.get('structures/students/list', { department: departmentId }))
  const other = classmates.find(s => s.id !== child.id)
  expect(other, 'the class has another student').toBeTruthy()

  return {
    childId: child.id as number,
    otherStudentId: other!.id,
    classStudentIds: classmates.map(s => s.id),
    departmentId,
    lessonId: lessons[0].id,
    secondLessonId: lessons[1].id,
  }
}
