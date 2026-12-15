import { isAxiosError } from 'axios'
import api from './api'
import keycloak from './keycloak'
import { storeCenter, storedCenter } from './center'
import type { components } from '@/api/v1'
import { createStore } from 'zustand/vanilla'
import { useStore } from 'zustand'

/** Something the API names by id and title (a school, a class, a role). */
export interface NamedItem {
  id: number
  title: string
  enabled?: boolean
}

export interface StudentSummary {
  id: number
  firstName: string
  lastName: string
  title?: string
  gender?: string
  registrationNumber?: string
}

export interface Profile {
  id: number
  firstName?: string
  lastName?: string
  email?: string
  userType: 'STAFF' | 'GUARDIAN'
  school?: NamedItem
  schools?: NamedItem[]
  students: StudentSummary[]
  authorities: { authority: string }[]
  roles?: NamedItem[]
}

/** `GET /v1/me`: the centers the person may act in, with their roles there, and the active one. */
export type Me = components['schemas']['MeView']

interface SessionState {
  profile: Profile | null
  me: Me | null
  /** The child a guardian is currently viewing (survives a page refresh within this browser tab). */
  student: StudentSummary | null
}

function readSelectedStudent(): StudentSummary | null {
  try {
    return JSON.parse(sessionStorage.getItem('selectedStudent') ?? 'null')
  } catch {
    return null
  }
}

/** Readable outside React (router guards, the API client) and subscribed to by components through useSession. */
export const session = createStore<SessionState>()(() => ({ profile: null, me: null, student: readSelectedStudent() }))

export async function loadProfile() {
  if (!keycloak.authenticated) {
    return
  }
  const me = await loadMe()
  const { data } = await api.get<Profile>('users/profile')
  session.setState({ profile: data, me })
}

/**
 * The person's centers. A remembered center they may no longer act in (403) is forgotten. Staff keep the active
 * center the API chose; guardians send none and see all their children.
 */
async function loadMe(): Promise<Me> {
  let me: Me
  try {
    me = (await api.get<Me>('v1/me')).data
  } catch (error) {
    if (!storedCenter() || !isAxiosError(error) || error.response?.status !== 403) throw error
    storeCenter(null)
    me = (await api.get<Me>('v1/me')).data
  }
  storeCenter(me.userType === 'STAFF' ? me.activeCenter?.id : null)
  return me
}

/** Switches the center a staff member acts in; the caller drops the data loaded for the previous one. */
export async function selectCenter(id: number) {
  storeCenter(id)
  await loadProfile()
}

/** Remembers which child a guardian views; the API still checks guardianship on every call. */
export function selectStudent(student: StudentSummary) {
  sessionStorage.setItem('selectedStudent', JSON.stringify(student))
  session.setState({ student })
}

export const isStaff = (state = session.getState()) => state.profile?.userType === 'STAFF'
export const isGuardian = (state = session.getState()) => state.profile?.userType === 'GUARDIAN'
export const hasAuthority = (authority: string, state = session.getState()) =>
  !!state.profile?.authorities?.some(right => right.authority === authority)

/** Session state and the helpers derived from it, for components. */
export function useSession() {
  const state = useStore(session)
  return {
    ...state,
    isStaff: isStaff(state),
    isGuardian: isGuardian(state),
    /** The centers to choose from: shown only when there is more than one. */
    centers: state.me?.userType === 'STAFF' ? state.me.centers : [],
    activeCenter: state.me?.activeCenter ?? null,
    hasAuthority: (authority: string) => hasAuthority(authority, state),
  }
}
