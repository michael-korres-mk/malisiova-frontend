import { beforeEach, describe, expect, it, vi } from 'vitest'
import { act, renderHook } from '@testing-library/react'
import api from './api'
import { AxiosError, AxiosHeaders } from 'axios'
import { hasAuthority, isGuardian, isStaff, loadProfile, selectCenter, selectStudent, session, useSession, type Me, type Profile } from './session'
import { storedCenter } from './center'

vi.mock('./api', async importOriginal => ({ ...(await importOriginal<object>()), default: { get: vi.fn() } }))

const staff: Profile = {
  id: 1, userType: 'STAFF', students: [], authorities: [{ authority: 'evaluations_edit' }], school: { id: 3, title: 'Κέντρο' },
}
const center = (id: number, title: string) => ({ center: { id, title, enabled: true }, roles: [{ id: 5, title: 'Καθηγητής', enabled: true }] })
const meStaff: Me = {
  id: 1, userType: 'STAFF', activeCenter: { id: 3, title: 'Κέντρο', enabled: true }, centers: [center(3, 'Κέντρο'), center(4, 'Κέντρο Β')], platformRoles: [],
}
const refused = () => new AxiosError('Forbidden', '403', undefined, undefined,
  { status: 403, statusText: 'Forbidden', data: {}, headers: {}, config: { headers: new AxiosHeaders() } })
const guardian: Profile = {
  id: 2, userType: 'GUARDIAN', authorities: [], students: [{ id: 7, firstName: 'Μαρία', lastName: 'Παπά' }],
}

describe('session helpers', () => {
  beforeEach(() => {
    session.setState({ profile: null, me: null, student: null })
    localStorage.clear()
    vi.mocked(api.get).mockReset()
  })

  it('tell staff from guardians', () => {
    expect(isStaff({ profile: staff, me: null, student: null })).toBe(true)
    expect(isGuardian({ profile: staff, me: null, student: null })).toBe(false)
    expect(isGuardian({ profile: guardian, me: null, student: null })).toBe(true)
    expect(isStaff()).toBe(false) // nobody signed in
  })

  it('check rights by name', () => {
    expect(hasAuthority('evaluations_edit', { profile: staff, me: null, student: null })).toBe(true)
    expect(hasAuthority('users_edit', { profile: staff, me: null, student: null })).toBe(false)
    expect(hasAuthority('evaluations_edit')).toBe(false)
  })

  it('load the profile of the signed-in user and their centers, remembering the active one', async () => {
    vi.mocked(api.get).mockResolvedValueOnce({ data: meStaff }).mockResolvedValueOnce({ data: staff })
    await loadProfile()
    expect(api.get).toHaveBeenCalledWith('v1/me')
    expect(api.get).toHaveBeenCalledWith('users/profile')
    expect(session.getState().profile).toEqual(staff)
    expect(storedCenter()).toBe(3)
  })

  it('switch center, and forget a center the person may no longer act in', async () => {
    vi.mocked(api.get)
      .mockRejectedValueOnce(refused())
      .mockResolvedValueOnce({ data: { ...meStaff, activeCenter: meStaff.centers[1].center } })
      .mockResolvedValueOnce({ data: staff })
    await selectCenter(99)
    expect(storedCenter()).toBe(4)
    expect(api.get).toHaveBeenCalledTimes(3)
  })

  it('offer a center choice to staff only', () => {
    const { result } = renderHook(() => useSession())
    act(() => session.setState({ profile: staff, me: meStaff }))
    expect(result.current.centers).toHaveLength(2)
    act(() => session.setState({ profile: guardian, me: { ...meStaff, userType: 'GUARDIAN' } }))
    expect(result.current.centers).toHaveLength(0)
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
