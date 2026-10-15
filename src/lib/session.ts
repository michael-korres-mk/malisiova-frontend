import api from './api'
import keycloak from './keycloak'
import { createStore, useStore } from './store'

export interface PlainEntity {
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
  department?: PlainEntity & { schoolClass?: PlainEntity }
}

export interface Profile {
  id: number
  firstName?: string
  lastName?: string
  email?: string
  userType: 'STAFF' | 'GUARDIAN'
  school?: PlainEntity
  schools?: PlainEntity[]
  students: StudentSummary[]
  authorities: { authority: string }[]
  roles?: PlainEntity[]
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

export const session = createStore<SessionState>({ profile: null, student: readSelectedStudent() })

export async function loadProfile() {
  if (!keycloak.authenticated) {
    return
  }
  const { data } = await api.get<Profile>('users/profile')
  session.set({ profile: data })
}

/** Remembers which child a guardian views; the API still checks guardianship on every call. */
export function selectStudent(student: StudentSummary) {
  sessionStorage.setItem('selectedStudent', JSON.stringify(student))
  session.set({ student })
}

export const isStaff = (state = session.get()) => state.profile?.userType === 'STAFF'
export const isGuardian = (state = session.get()) => state.profile?.userType === 'GUARDIAN'
export const hasAuthority = (authority: string, state = session.get()) =>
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
