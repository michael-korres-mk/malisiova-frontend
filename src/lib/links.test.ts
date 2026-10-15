import { describe, expect, it } from 'vitest'
import type { LinkTarget, StaticRoutePath } from './links'

/**
 * Link targets are checked by the compiler (tsc -b covers this file): each @ts-expect-error below must stay an
 * error, so a loosened LinkTarget type fails the build.
 */
describe('LinkTarget', () => {
  it('accepts registered paths with their params and search', () => {
    const targets: LinkTarget[] = [
      { to: '/admin' },
      { to: '/users-edit/{-$id}', search: { insert: true } },
      { to: '/users-edit/{-$id}', params: { id: '4' }, search: { view: true } },
      { to: '/admin/events-responses/$id', params: { id: '9' } },
      { to: '/staff/grades-edit/{-$id}', search: { insert: true, department: 2 } },
    ]
    expect(targets).toHaveLength(5)
  })

  it('rejects unknown paths, missing params and unknown search keys', () => {
    // @ts-expect-error not a route
    const unknown: LinkTarget = { to: '/admin/nowhere' }
    // @ts-expect-error $id is required
    const missing: LinkTarget = { to: '/admin/events-responses/$id' }
    // @ts-expect-error the users editor has no "department" search parameter
    const search: LinkTarget = { to: '/users-edit/{-$id}', search: { department: 2 } }
    // @ts-expect-error navigation items cannot point at a page that needs params
    const nav: StaticRoutePath = '/admin/events-responses/$id'
    expect([unknown, missing, search, nav]).toHaveLength(4)
  })
})
