import { beforeEach, describe, expect, it, vi } from 'vitest'
import { act, renderHook } from '@testing-library/react'
import api from './api'
import { hasAuthority, isGuardian, isStaff, loadProfile, selectStudent, session, useSession, type Profile } from './session'

vi.mock('./api', async importOriginal => ({ ...(await importOriginal<object>()), default: { get: vi.fn() } }))

const staff: Profile = {
  id: 1, userType: 'STAFF', students: [], authorities: [{ authority: 'evaluations_edit' }], school: { id: 3, title: 'Κέντρο' },
}
const guardian: Profile = {
  id: 2, userType: 'GUARDIAN', authorities: [], students: [{ id: 7, firstName: 'Μαρία', lastName: 'Παπά' }],
}

describe('session helpers', () => {
  beforeEach(() => session.setState({ profile: null, student: null }))

  it('tell staff from guardians', () => {
    expect(isStaff({ profile: staff, student: null })).toBe(true)
    expect(isGuardian({ profile: staff, student: null })).toBe(false)
    expect(isGuardian({ profile: guardian, student: null })).toBe(true)
    expect(isStaff()).toBe(false) // nobody signed in
  })

  it('check rights by name', () => {
    expect(hasAuthority('evaluations_edit', { profile: staff, student: null })).toBe(true)
    expect(hasAuthority('users_edit', { profile: staff, student: null })).toBe(false)
    expect(hasAuthority('evaluations_edit')).toBe(false)
  })

  it('load the profile of the signed-in user', async () => {
    vi.mocked(api.get).mockResolvedValueOnce({ data: staff })
    await loadProfile()
    expect(api.get).toHaveBeenCalledWith('users/profile')
    expect(session.getState().profile).toEqual(staff)
  })

  it('remember the chosen child for the browser tab', () => {
    selectStudent(guardian.students[0])
    expect(session.getState().student?.id).toBe(7)
    expect(JSON.parse(sessionStorage.getItem('selectedStudent')!)).toMatchObject({ id: 7 })
  })

  it('give components the state and the derived helpers, updating on change', () => {
    const { result } = renderHook(() => useSession())
    expect(result.current.isStaff).toBe(false)
    act(() => session.setState({ profile: staff }))
    expect(result.current.isStaff).toBe(true)
    expect(result.current.hasAuthority('evaluations_edit')).toBe(true)
  })
})
