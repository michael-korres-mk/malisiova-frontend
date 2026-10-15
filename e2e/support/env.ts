import { existsSync, readFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const __dirname = dirname(fileURLToPath(import.meta.url))

export const API_URL = process.env.E2E_API_URL ?? 'http://localhost:8080/api/'
export const KEYCLOAK_URL = process.env.E2E_KEYCLOAK_URL ?? 'http://localhost:8180'
export const REALM = process.env.E2E_REALM ?? 'malisiova'

export type Role = 'admin' | 'secretariat' | 'teacher' | 'guardian'
export const ROLES: Role[] = ['admin', 'secretariat', 'teacher', 'guardian']

// Default: the dev realm next to this repo's sibling backend checkout.
const REALM_FILE = process.env.E2E_REALM_FILE
  ?? resolve(__dirname, '../../../../IdeaProjects/malisiova-backend/docker/keycloak/malisiova-realm.json')

let realmUsers: { username: string; credentials: { value: string }[] }[] | undefined

/** Dev-only test passwords: E2E_PASSWORD_<USERNAME> wins, otherwise the dev realm export. */
export function passwordFor(username: Role): string {
  const fromEnv = process.env[`E2E_PASSWORD_${username.toUpperCase()}`]
  if (fromEnv) return fromEnv
  if (!realmUsers) {
    if (!existsSync(REALM_FILE)) {
      throw new Error(`No password for "${username}": set E2E_PASSWORD_${username.toUpperCase()} or E2E_REALM_FILE (looked for ${REALM_FILE})`)
    }
    // The realm export may start with a byte-order mark, which JSON.parse refuses.
    realmUsers = JSON.parse(readFileSync(REALM_FILE, 'utf8').replace(/^\uFEFF/, '')).users
  }
  const user = realmUsers!.find(u => u.username === username)
  if (!user) throw new Error(`User "${username}" not found in ${REALM_FILE}`)
  return user.credentials[0].value
}

/** yyyy-mm-dd in local (Europe/Athens) time. */
export const isoDate = (offsetDays = 0) => {
  const d = new Date()
  d.setDate(d.getDate() + offsetDays)
  return d.toLocaleDateString('sv-SE', { timeZone: 'Europe/Athens' })
}
