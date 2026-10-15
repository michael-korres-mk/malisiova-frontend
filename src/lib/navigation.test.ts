import { describe, expect, it } from 'vitest'
import { GUARDIAN_NAV, STAFF_NAV, isNavActive, type NavItem } from './navigation'

const home: NavItem = STAFF_NAV.find(item => item.title === 'Home')!
const grades: NavItem = STAFF_NAV.find(item => item.title === 'Grades')!
const announcements: NavItem = STAFF_NAV.find(item => item.title === 'Announcements')!

describe('isNavActive', () => {
  it('marks home only on its own address (with or without a trailing slash)', () => {
    expect(isNavActive(home, '/admin')).toBe(true)
    expect(isNavActive(home, '/admin/')).toBe(true)
    expect(isNavActive(home, '/admin/announcements-list')).toBe(false)
  })

  it('marks a section on its pages, including its editors', () => {
    expect(isNavActive(grades, '/staff/grades')).toBe(true)
    expect(isNavActive(grades, '/staff/grades-edit/12')).toBe(true)
    expect(isNavActive(grades, '/staff/attendance')).toBe(false)
  })

  it('uses the match prefix to cover a section\'s list and edit pages', () => {
    expect(isNavActive(announcements, '/admin/announcements-list')).toBe(true)
    expect(isNavActive(announcements, '/admin/announcements-edit/3')).toBe(true)
    expect(isNavActive(announcements, '/admin/events-list')).toBe(false)
  })
})

describe('menus', () => {
  it('start with home and give parents a way to switch child', () => {
    expect(STAFF_NAV[0]).toMatchObject({ to: '/admin', exact: true })
    expect(GUARDIAN_NAV[0]).toMatchObject({ to: '/guardian', exact: true })
    expect(GUARDIAN_NAV.at(-1)?.to).toBe('/student-select')
  })
})
