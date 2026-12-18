import type { SvgIconComponent } from '@mui/icons-material'
import HomeOutlined from '@mui/icons-material/HomeOutlined'
import FactCheckOutlined from '@mui/icons-material/FactCheckOutlined'
import SchoolOutlined from '@mui/icons-material/SchoolOutlined'
import RateReviewOutlined from '@mui/icons-material/RateReviewOutlined'
import CampaignOutlined from '@mui/icons-material/CampaignOutlined'
import MenuBookOutlined from '@mui/icons-material/MenuBookOutlined'
import SwapHorizOutlined from '@mui/icons-material/SwapHorizOutlined'
import AccountTreeOutlined from '@mui/icons-material/AccountTreeOutlined'
import EventNoteOutlined from '@mui/icons-material/EventNoteOutlined'
import ClassOutlined from '@mui/icons-material/ClassOutlined'
import StairsOutlined from '@mui/icons-material/StairsOutlined'
import GroupsOutlined from '@mui/icons-material/GroupsOutlined'
import PeopleOutlined from '@mui/icons-material/PeopleOutlined'
import BadgeOutlined from '@mui/icons-material/BadgeOutlined'
import ListAltOutlined from '@mui/icons-material/ListAltOutlined'
import ReportProblemOutlined from '@mui/icons-material/ReportProblemOutlined'
import CalendarMonthOutlined from '@mui/icons-material/CalendarMonthOutlined'
import EventRepeatOutlined from '@mui/icons-material/EventRepeatOutlined'
import HistoryOutlined from '@mui/icons-material/HistoryOutlined'
import HowToVoteOutlined from '@mui/icons-material/HowToVoteOutlined'
import TuneOutlined from '@mui/icons-material/TuneOutlined'
import EventBusyOutlined from '@mui/icons-material/EventBusyOutlined'
import CelebrationOutlined from '@mui/icons-material/CelebrationOutlined'
import AssignmentOutlined from '@mui/icons-material/AssignmentOutlined'
import MailOutlined from '@mui/icons-material/MailOutlined'
import EventOutlined from '@mui/icons-material/EventOutlined'
import ManageAccountsOutlined from '@mui/icons-material/ManageAccountsOutlined'
import type { StaticRoutePath } from './links'
import { ORGANIZATION_RIGHTS, RIGHTS } from './rights'
import { holdsAny } from './access'
import { tKey } from '@/lib/i18n'

/** Sidebar sections; a section is drawn only when the user may open one of its entries. */
export type NavGroup = 'school' | 'office'

export const NAV_GROUPS: { id: NavGroup, title: string }[] = [
  { id: 'school', title: tKey('School') },
  { id: 'office', title: tKey('Office') },
]

export interface NavItem {
  /** Translation key. */
  title: string
  to: StaticRoutePath
  icon: SvgIconComponent
  /** Home is active only on its own address; a section also for the pages under it. */
  exact?: boolean
  /** Path prefix(es) that mark the section as current (defaults to `to`). */
  match?: string | string[]
  /**
   * The right(s) the entry needs: shown only to users holding one of them (SEC-NAV-001). They are the rights the API
   * checks for the screen's data (`@PreAuthorize`), so the API still decides; no rights means everyone of the type.
   */
  authorities?: readonly string[]
  /** Sidebar section; none for the entries above the sections (Home, Change student). */
  group?: NavGroup
  /** A counter drawn beside the entry: open SOS notes (red). */
  counter?: 'sos'
}

/** Administration of the center: school years, lessons, grade levels, groups, students, staff and the program's setup. */
export const ORGANIZATION_NAV: NavItem[] = [
  { title: tKey('School years'), to: '/admin/school-years-list', icon: EventNoteOutlined, authorities: RIGHTS.schoolYears },
  { title: tKey('Lessons'), to: '/admin/lessons-list', icon: ClassOutlined, authorities: RIGHTS.structure },
  { title: tKey('Grade levels'), to: '/admin/grade-levels-list', icon: StairsOutlined, authorities: RIGHTS.structure },
  { title: tKey('Groups'), to: '/admin/groups-list', icon: GroupsOutlined, authorities: RIGHTS.structure },
  { title: tKey('Students'), to: '/admin/students-list', icon: PeopleOutlined, authorities: RIGHTS.students },
  { title: tKey('Staff'), to: '/admin/staff-list', icon: BadgeOutlined, authorities: RIGHTS.users },
  { title: tKey('Program setup'), to: '/admin/program-setup', icon: TuneOutlined, authorities: RIGHTS.programSetup },
]

export const STAFF_NAV: NavItem[] = [
  { title: tKey('Home'), to: '/admin', icon: HomeOutlined, exact: true },
  { title: tKey('Program'), to: '/admin/program', icon: CalendarMonthOutlined, authorities: RIGHTS.program, exact: true, group: 'school' },
  { title: tKey('Attendance'), to: '/staff/attendance', icon: FactCheckOutlined, authorities: RIGHTS.attendance, group: 'school' },
  { title: tKey('Grades'), to: '/staff/grades', icon: SchoolOutlined, authorities: RIGHTS.grades, group: 'school' },
  { title: tKey('Student evaluations'), to: '/staff/evaluations', icon: RateReviewOutlined, authorities: RIGHTS.evaluations, group: 'school' },
  {
    title: tKey('Announcements'), to: '/admin/announcements-list', icon: CampaignOutlined, match: '/admin/announcements',
    authorities: RIGHTS.announcements, group: 'school',
  },
  { title: tKey('Events'), to: '/admin/events-list', icon: CelebrationOutlined, match: '/admin/events', authorities: RIGHTS.events, group: 'school' },
  {
    title: tKey('Taught Materials'), to: '/admin/taught-materials-list', icon: MenuBookOutlined, match: '/admin/taught-materials',
    authorities: RIGHTS.taughtMaterials, group: 'school',
  },
  { title: tKey('Material lists'), to: '/admin/material-lists', icon: ListAltOutlined, authorities: RIGHTS.materialLists, group: 'school' },
  { title: tKey('Knowledge gaps'), to: '/admin/knowledge-gaps', icon: ReportProblemOutlined, authorities: RIGHTS.knowledgeGaps, group: 'school' },
  { title: tKey('Program changes'), to: '/admin/program-changes', icon: HistoryOutlined, authorities: RIGHTS.programChanges, group: 'school' },
  { title: tKey('Missing makeups'), to: '/admin/program-makeups', icon: EventRepeatOutlined, authorities: RIGHTS.programChanges, group: 'school' },
  {
    title: tKey('Program proposals'), to: '/admin/program-proposals', icon: HowToVoteOutlined,
    authorities: RIGHTS.programProposals, group: 'school',
  },
  {
    title: tKey('Availability'), to: '/admin/availability', icon: EventBusyOutlined,
    authorities: RIGHTS.availability, group: 'school',
  },
  {
    title: tKey('Organization'), to: '/admin/organization', icon: AccountTreeOutlined,
    match: ['/admin/organization', '/admin/school-years', '/admin/lessons', '/admin/grade-levels', '/admin/groups', '/admin/students', '/admin/staff-', '/admin/program-setup'],
    authorities: ORGANIZATION_RIGHTS, group: 'school',
  },
  { title: tKey('Users'), to: '/users-list', icon: ManageAccountsOutlined, match: ['/users'], authorities: RIGHTS.users, group: 'school' },
  // Office (ORG-ROL-003): the Secretariat's notes, mail and calendar
  { title: tKey('Notes'), to: '/office/notes', icon: AssignmentOutlined, authorities: RIGHTS.notes, group: 'office', counter: 'sos' },
  { title: tKey('Mail'), to: '/office/mail', icon: MailOutlined, authorities: RIGHTS.mail, group: 'office' },
  { title: tKey('Calendar'), to: '/office/calendar', icon: EventOutlined, authorities: RIGHTS.calendar, group: 'office' },
]

export const GUARDIAN_NAV: NavItem[] = [
  { title: tKey('Home'), to: '/guardian', icon: HomeOutlined, exact: true },
  { title: tKey('Lesson program'), to: '/guardian/program', icon: CalendarMonthOutlined, authorities: RIGHTS.program, exact: true, group: 'school' },
  { title: tKey('Attendance'), to: '/guardian/attendance', icon: FactCheckOutlined, authorities: RIGHTS.attendance, group: 'school' },
  { title: tKey('Grades'), to: '/guardian/grades', icon: SchoolOutlined, authorities: RIGHTS.grades, group: 'school' },
  { title: tKey('Student evaluations'), to: '/guardian/evaluations', icon: RateReviewOutlined, authorities: RIGHTS.evaluations, group: 'school' },
  {
    title: tKey('Announcements'), to: '/guardian/announcements-list', icon: CampaignOutlined, match: '/guardian/announcements',
    authorities: RIGHTS.announcements, group: 'school',
  },
  { title: tKey('Events'), to: '/guardian/events-list', icon: CelebrationOutlined, match: '/guardian/events', authorities: RIGHTS.events, group: 'school' },
  {
    title: tKey('Taught Materials'), to: '/guardian/taught-materials-list', icon: MenuBookOutlined, match: '/guardian/taught-materials',
    authorities: RIGHTS.taughtMaterials, group: 'school',
  },
  {
    title: tKey('Program proposals'), to: '/guardian/program-proposals', icon: HowToVoteOutlined,
    authorities: RIGHTS.guardianProgramProposals, group: 'school',
  },
  { title: tKey('Availability'), to: '/guardian/availability', icon: EventBusyOutlined, authorities: RIGHTS.guardianAvailability, group: 'school' },
  { title: tKey('Change student'), to: '/student-select', icon: SwapHorizOutlined },
]

/** The items the user may see. */
export const allowedNav = (items: NavItem[], hasAuthority: (authority: string) => boolean) =>
  items.filter(item => holdsAny(item.authorities, hasAuthority))

/** The user's menu: the list for their type (staff or guardian), cut to the entries their rights allow. */
export function navFor(user: { isStaff: boolean, isGuardian: boolean, hasAuthority: (authority: string) => boolean }) {
  return allowedNav(user.isStaff ? STAFF_NAV : user.isGuardian ? GUARDIAN_NAV : [], user.hasAuthority)
}

export interface NavSection {
  /** Absent for the entries above the sections. */
  group?: (typeof NAV_GROUPS)[number]
  items: NavItem[]
}

/**
 * The menu as the sidebar draws it: ungrouped entries first except the last ones (Home on top, Change student at
 * the end), then each section that has entries. Empty sections are left out.
 */
export function groupNav(items: NavItem[]): NavSection[] {
  const firstGrouped = items.findIndex(item => item.group)
  const top = firstGrouped < 0 ? items : items.slice(0, firstGrouped).filter(item => !item.group)
  const bottom = firstGrouped < 0 ? [] : items.slice(firstGrouped).filter(item => !item.group)
  const sections: NavSection[] = [
    { items: top },
    ...NAV_GROUPS.map(group => ({ group, items: items.filter(item => item.group === group.id) })),
    { items: bottom },
  ]
  return sections.filter(section => section.items.length > 0)
}

export function isNavActive(item: NavItem, pathname: string) {
  const path = pathname.replace(/\/$/, '') || '/'
  return item.exact ? path === item.to : [item.match ?? item.to].flat().some(prefix => path.startsWith(prefix))
}
