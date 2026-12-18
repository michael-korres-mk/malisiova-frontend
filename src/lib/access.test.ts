import { describe, expect, it } from 'vitest'
import { NotAllowedError, holdsAny, requireRouteRights } from './access'

const has = (...rights: string[]) => (authority: string) => rights.includes(authority)

describe('page guards @SEC-NAV-001', () => {
  it('open a page without rights to everyone in its area', () => {
    expect(holdsAny(undefined, has())).toBe(true)
  })

  it('open a page with any one of its rights', () => {
    expect(holdsAny(['program_view', 'program_own_view'], has('program_own_view'))).toBe(true)
    expect(holdsAny(['program_view', 'program_own_view'], has('attendance_view'))).toBe(false)
  })

  it('refuse when any matched route asks for a right the user lacks', () => {
    const matches = [{ staticData: {} }, { staticData: { rights: ['users_view'] } }]
    expect(() => requireRouteRights(matches, has('attendance_view'))).toThrow(NotAllowedError)
    expect(() => requireRouteRights(matches, has('users_view'))).not.toThrow()
  })
})
