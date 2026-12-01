import api from './api'
import keycloak from './keycloak'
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
  department?: NamedItem & { schoolClass?: NamedItem }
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

interface SessionState {
  profile: Profile | null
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
export const session = createStore<SessionState>()(() => ({ profile: null, student: readSelectedStudent() }))

export async function loadProfile() {
  if (!keycloak.authenticated) {
    return
  }
  const { data } = await api.get<Profile>('users/profile')
  session.setState({ profile: data })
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
    hasAuthority: (authority: string) => hasAuthority(authority, state),
  }
}
