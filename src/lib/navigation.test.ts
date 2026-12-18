import { describe, expect, it } from 'vitest'
import { GUARDIAN_NAV, ORGANIZATION_NAV, STAFF_NAV, allowedNav, groupNav, isNavActive, navFor, type NavItem } from './navigation'

const home: NavItem = STAFF_NAV.find(item => item.title === 'Home')!
const grades: NavItem = STAFF_NAV.find(item => item.title === 'Grades')!
const announcements: NavItem = STAFF_NAV.find(item => item.title === 'Announcements')!
const organization: NavItem = STAFF_NAV.find(item => item.title === 'Organization')!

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

  it('marks organization on every structure screen', () => {
    expect(isNavActive(organization, '/admin/organization')).toBe(true)
    expect(isNavActive(organization, '/admin/groups-edit/4')).toBe(true)
    expect(isNavActive(organization, '/admin/students-list')).toBe(true)
    expect(isNavActive(organization, '/admin/announcements-list')).toBe(false)
  })
})

const has = (...rights: string[]) => (authority: string) => rights.includes(authority)

/** The rights of the built-in roles (backend reference data and later change sets) that the menu looks at. */
const TEACHER = ['events_view', 'announcements_view', 'assessments_view', 'taught_view', 'attendance_view', 'evaluations_view', 'program_own_view',
  'availability_self_edit', 'program_change_proposals_edit', 'program_change_responses_edit']
const SECRETARIAT = ['events_view', 'users_view', 'announcements_view', 'assessments_view', 'taught_view', 'attendance_view', 'evaluations_view',
  'program_view', 'program_changes_view', 'program_change_proposals_edit', 'availability_center_view', 'knowledge_gaps_view',
  'office_notes_view', 'office_notes_edit', 'calendar_view', 'calendar_edit', 'mail_view']
const GUARDIAN = ['events_view', 'announcements_view', 'assessments_view', 'taught_view', 'attendance_view', 'evaluations_view', 'program_own_view',
  'availability_self_edit', 'program_change_responses_edit']

describe('allowedNav', () => {

  it('hides organization from staff without a structure, student or school-year right', () => {
    expect(allowedNav(STAFF_NAV, has()).map(item => item.title)).not.toContain('Organization')
    expect(allowedNav(STAFF_NAV, has('students_view')).map(item => item.title)).toContain('Organization')
  })

  it('offers only the structure screens the user may open', () => {
    expect(allowedNav(ORGANIZATION_NAV, has('structure_view')).map(item => item.to))
      .toEqual(['/admin/lessons-list', '/admin/grade-levels-list', '/admin/groups-list'])
  })
})

describe('menus', () => {
  it('start with home and give parents a way to switch child', () => {
    expect(STAFF_NAV[0]).toMatchObject({ to: '/admin', exact: true })
    expect(GUARDIAN_NAV[0]).toMatchObject({ to: '/guardian', exact: true })
    expect(GUARDIAN_NAV.at(-1)?.to).toBe('/student-select')
  })
})

describe('menus follow rights @SEC-NAV-001', () => {
  const titles = (items: NavItem[]) => items.map(item => item.title)

  it('give every entry but Home and Change student the right the API checks for its screen', () => {
    for (const item of [...STAFF_NAV, ...GUARDIAN_NAV]) {
      if (item.exact && item.title === 'Home' || item.to === '/student-select') expect(item.authorities).toBeUndefined()
      else expect(item.authorities?.length).toBeGreaterThan(0)
    }
    expect(STAFF_NAV.find(item => item.to === '/staff/attendance')?.authorities).toEqual(['attendance_view'])
    expect(STAFF_NAV.find(item => item.to === '/staff/grades')?.authorities).toEqual(['assessments_view'])
    expect(STAFF_NAV.find(item => item.to === '/admin/announcements-list')?.authorities).toEqual(['announcements_view'])
    expect(STAFF_NAV.find(item => item.to === '/admin/program')?.authorities).toEqual(['program_view', 'program_own_view'])
    expect(STAFF_NAV.find(item => item.to === '/admin/events-list')?.authorities).toEqual(['events_view'])
    expect(STAFF_NAV.find(item => item.to === '/users-list')?.authorities).toEqual(['users_view'])
    expect(GUARDIAN_NAV.find(item => item.to === '/guardian/events-list')?.authorities).toEqual(['events_view'])
  })

  it('offer a staff member with no rights only Home', () => {
    expect(titles(navFor({ isStaff: true, isGuardian: false, hasAuthority: has() }))).toEqual(['Home'])
  })

  it('offer a teacher only the areas the teacher holds a right for', () => {
    const teacher = titles(navFor({ isStaff: true, isGuardian: false, hasAuthority: has(...TEACHER) }))
    expect(teacher).toEqual(['Home', 'Program', 'Attendance', 'Grades', 'Student evaluations', 'Announcements', 'Events',
      'Taught Materials', 'Material lists', 'Program proposals', 'Availability'])
    expect(teacher).not.toContain('Users')
    expect(teacher).not.toContain('Organization')
    expect(teacher).not.toContain('Program changes')
    expect(teacher).not.toContain('Knowledge gaps')
  })

  it('offer the secretariat more than a teacher', () => {
    const secretariat = titles(navFor({ isStaff: true, isGuardian: false, hasAuthority: has(...SECRETARIAT) }))
    expect(secretariat).toEqual(expect.arrayContaining(['Program changes', 'Missing makeups', 'Knowledge gaps', 'Organization', 'Users', 'Events']))
    expect(secretariat.length).toBeGreaterThan(titles(navFor({ isStaff: true, isGuardian: false, hasAuthority: has(...TEACHER) })).length)
  })

  it('keep the guardian entries and Change student, and drop an area the guardian has no right for', () => {
    expect(titles(navFor({ isStaff: false, isGuardian: true, hasAuthority: has(...GUARDIAN) }))).toEqual(titles(GUARDIAN_NAV))
    const withoutGrades = titles(navFor({ isStaff: false, isGuardian: true, hasAuthority: has(...GUARDIAN.filter(r => r !== 'assessments_view')) }))
    expect(withoutGrades).not.toContain('Grades')
    expect(withoutGrades.at(-1)).toBe('Change student')
  })

  it('give the office entries to the secretariat by their own rights, not to teachers @ORG-ROL-003', () => {
    const office = (rights: string[]) => groupNav(navFor({ isStaff: true, isGuardian: false, hasAuthority: has(...rights) }))
      .find(section => section.group?.id === 'office')?.items.map(item => [item.title, item.to])
    expect(office(SECRETARIAT)).toEqual([['Notes', '/office/notes'], ['Mail', '/office/mail'], ['Calendar', '/office/calendar']])
    expect(office(['mail_view'])).toEqual([['Mail', '/office/mail']])
    expect(office(TEACHER)).toBeUndefined()
  })

  it('offer nothing to a user of neither type', () => {
    expect(navFor({ isStaff: false, isGuardian: false, hasAuthority: has(...SECRETARIAT) })).toEqual([])
  })
})

describe('groupNav @SEC-NAV-001', () => {
  it('puts Home on top, the School entries in their section and leaves out the empty Office section', () => {
    const sections = groupNav(allowedNav(STAFF_NAV, has(...TEACHER)))
    expect(sections.map(section => section.group?.id)).toEqual([undefined, 'school'])
    expect(sections[0].items.map(item => item.title)).toEqual(['Home'])
    expect(sections[1].items[0].title).toBe('Program')
  })

  it('keeps Change student below the sections for guardians', () => {
    const sections = groupNav(GUARDIAN_NAV)
    expect(sections.map(section => section.group?.id)).toEqual([undefined, 'school', undefined])
    expect(sections.at(-1)?.items.map(item => item.to)).toEqual(['/student-select'])
  })

  it('draws an Office section once it has entries', () => {
    const notes: NavItem = { title: 'Notes', to: '/admin', icon: STAFF_NAV[0].icon, group: 'office' }
    expect(groupNav([...STAFF_NAV, notes]).map(section => section.group?.id)).toEqual([undefined, 'school', 'office'])
  })
})
