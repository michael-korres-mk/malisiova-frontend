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
import GridOnOutlined from '@mui/icons-material/GridOnOutlined'
import HowToVoteOutlined from '@mui/icons-material/HowToVoteOutlined'
import TuneOutlined from '@mui/icons-material/TuneOutlined'
import EventBusyOutlined from '@mui/icons-material/EventBusyOutlined'
import type { StaticRoutePath } from './links'
import { tKey } from '@/lib/i18n'

/** Sidebar sections; a section is drawn only when the user may open one of its entries. */
export type NavGroup = 'school' | 'office'

export const NAV_GROUPS: { id: NavGroup, title: string }[] = [
  { id: 'school', title: tKey('School') },
  // Office entries (notes, mail, calendar) come with the office home; none exist yet.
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
  authorities?: string[]
  /** Sidebar section; none for the entries above the sections (Home, Change student). */
  group?: NavGroup
}

/** Administration of the center: school years, lessons, grade levels, groups, students, staff and the program's setup. */
export const ORGANIZATION_NAV: NavItem[] = [
  { title: tKey('School years'), to: '/admin/school-years-list', icon: EventNoteOutlined, authorities: ['general_mainparameter_view'] },
  { title: tKey('Lessons'), to: '/admin/lessons-list', icon: ClassOutlined, authorities: ['structure_view'] },
  { title: tKey('Grade levels'), to: '/admin/grade-levels-list', icon: StairsOutlined, authorities: ['structure_view'] },
  { title: tKey('Groups'), to: '/admin/groups-list', icon: GroupsOutlined, authorities: ['structure_view'] },
  { title: tKey('Students'), to: '/admin/students-list', icon: PeopleOutlined, authorities: ['students_view'] },
  { title: tKey('Staff'), to: '/admin/staff-list', icon: BadgeOutlined, authorities: ['users_view'] },
  { title: tKey('Program setup'), to: '/admin/program-setup', icon: TuneOutlined, authorities: ['program_view'] },
]

const PROGRAM_RIGHTS = ['program_view', 'program_own_view']

export const STAFF_NAV: NavItem[] = [
  { title: tKey('Home'), to: '/admin', icon: HomeOutlined, exact: true },
  { title: tKey('Program'), to: '/admin/program', icon: CalendarMonthOutlined, authorities: PROGRAM_RIGHTS, exact: true, group: 'school' },
  { title: tKey('Attendance'), to: '/staff/attendance', icon: FactCheckOutlined, authorities: ['attendance_view'], group: 'school' },
  { title: tKey('Grades'), to: '/staff/grades', icon: SchoolOutlined, authorities: ['assessments_view'], group: 'school' },
  { title: tKey('Student evaluations'), to: '/staff/evaluations', icon: RateReviewOutlined, authorities: ['evaluations_view'], group: 'school' },
  {
    title: tKey('Announcements'), to: '/admin/announcements-list', icon: CampaignOutlined, match: '/admin/announcements',
    authorities: ['announcements_view'], group: 'school',
  },
  {
    title: tKey('Taught Materials'), to: '/admin/taught-materials-list', icon: MenuBookOutlined, match: '/admin/taught-materials',
    authorities: ['taught_view'], group: 'school',
  },
  { title: tKey('Material lists'), to: '/admin/material-lists', icon: ListAltOutlined, authorities: ['taught_view'], group: 'school' },
  { title: tKey('Knowledge gaps'), to: '/admin/knowledge-gaps', icon: ReportProblemOutlined, authorities: ['knowledge_gaps_view'], group: 'school' },
  { title: tKey('Timetable sheet'), to: '/admin/program-sheet', icon: GridOnOutlined, authorities: ['program_view'], group: 'school' },
  { title: tKey('Program changes'), to: '/admin/program-changes', icon: HistoryOutlined, authorities: ['program_changes_view'], group: 'school' },
  { title: tKey('Missing makeups'), to: '/admin/program-makeups', icon: EventRepeatOutlined, authorities: ['program_changes_view'], group: 'school' },
  {
    title: tKey('Program proposals'), to: '/admin/program-proposals', icon: HowToVoteOutlined,
    authorities: ['program_changes_view', 'program_change_proposals_edit', 'program_change_responses_edit'], group: 'school',
  },
  {
    title: tKey('Availability'), to: '/admin/availability', icon: EventBusyOutlined,
    authorities: ['availability_center_view', 'availability_self_edit'], group: 'school',
  },
  {
    title: tKey('Organization'), to: '/admin/organization', icon: AccountTreeOutlined,
    match: ['/admin/organization', '/admin/school-years', '/admin/lessons', '/admin/grade-levels', '/admin/groups', '/admin/students', '/admin/staff-', '/admin/program-setup'],
    authorities: [...new Set(ORGANIZATION_NAV.flatMap(item => item.authorities ?? []))], group: 'school',
  },
]

export const GUARDIAN_NAV: NavItem[] = [
  { title: tKey('Home'), to: '/guardian', icon: HomeOutlined, exact: true },
  { title: tKey('Lesson program'), to: '/guardian/program', icon: CalendarMonthOutlined, authorities: PROGRAM_RIGHTS, exact: true, group: 'school' },
  { title: tKey('Attendance'), to: '/guardian/attendance', icon: FactCheckOutlined, authorities: ['attendance_view'], group: 'school' },
  { title: tKey('Grades'), to: '/guardian/grades', icon: SchoolOutlined, authorities: ['assessments_view'], group: 'school' },
  { title: tKey('Student evaluations'), to: '/guardian/evaluations', icon: RateReviewOutlined, authorities: ['evaluations_view'], group: 'school' },
  {
    title: tKey('Announcements'), to: '/guardian/announcements-list', icon: CampaignOutlined, match: '/guardian/announcements',
    authorities: ['announcements_view'], group: 'school',
  },
  {
    title: tKey('Taught Materials'), to: '/guardian/taught-materials-list', icon: MenuBookOutlined, match: '/guardian/taught-materials',
    authorities: ['taught_view'], group: 'school',
  },
  {
    title: tKey('Program proposals'), to: '/guardian/program-proposals', icon: HowToVoteOutlined,
    authorities: ['program_change_responses_edit'], group: 'school',
  },
  { title: tKey('Availability'), to: '/guardian/availability', icon: EventBusyOutlined, authorities: ['availability_self_edit'], group: 'school' },
  { title: tKey('Change student'), to: '/student-select', icon: SwapHorizOutlined },
]

/** The items the user may see. */
export const allowedNav = (items: NavItem[], hasAuthority: (authority: string) => boolean) =>
  items.filter(item => !item.authorities || item.authorities.some(hasAuthority))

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
