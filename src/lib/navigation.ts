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
import type { StaticRoutePath } from './links'
import { tKey } from '@/lib/i18n'

export interface NavItem {
  /** Translation key. */
  title: string
  to: StaticRoutePath
  icon: SvgIconComponent
  /** Home is active only on its own address; a section also for the pages under it. */
  exact?: boolean
  /** Path prefix(es) that mark the section as current (defaults to `to`). */
  match?: string | string[]
  /** Shown only to users with one of these rights (the API still decides). */
  authorities?: string[]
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

export const STAFF_NAV: NavItem[] = [
  { title: tKey('Home'), to: '/admin', icon: HomeOutlined, exact: true },
  { title: tKey('Program'), to: '/admin/program', icon: CalendarMonthOutlined, authorities: ['program_view', 'program_own_view'], exact: true },
  { title: tKey('Program changes'), to: '/admin/program-changes', icon: HistoryOutlined, authorities: ['program_changes_view'] },
  { title: tKey('Missing makeups'), to: '/admin/program-makeups', icon: EventRepeatOutlined, authorities: ['program_changes_view'] },
  {
    title: tKey('Program proposals'), to: '/admin/program-proposals', icon: HowToVoteOutlined,
    authorities: ['program_changes_view', 'program_change_proposals_edit', 'program_change_responses_edit'],
  },
  { title: tKey('Availability'), to: '/admin/availability', icon: EventBusyOutlined, authorities: ['availability_center_view', 'availability_self_edit'] },
  { title: tKey('Attendance'), to: '/staff/attendance', icon: FactCheckOutlined },
  { title: tKey('Grades'), to: '/staff/grades', icon: SchoolOutlined },
  { title: tKey('Student evaluations'), to: '/staff/evaluations', icon: RateReviewOutlined },
  { title: tKey('Announcements'), to: '/admin/announcements-list', icon: CampaignOutlined, match: '/admin/announcements' },
  { title: tKey('Taught Materials'), to: '/admin/taught-materials-list', icon: MenuBookOutlined, match: '/admin/taught-materials' },
  { title: tKey('Material lists'), to: '/admin/material-lists', icon: ListAltOutlined, authorities: ['taught_view'] },
  { title: tKey('Knowledge gaps'), to: '/admin/knowledge-gaps', icon: ReportProblemOutlined, authorities: ['knowledge_gaps_view'] },
  {
    title: tKey('Organization'), to: '/admin/organization', icon: AccountTreeOutlined,
    match: ['/admin/organization', '/admin/school-years', '/admin/lessons', '/admin/grade-levels', '/admin/groups', '/admin/students', '/admin/staff-', '/admin/program-setup'],
    authorities: [...new Set(ORGANIZATION_NAV.flatMap(item => item.authorities ?? []))],
  },
]

export const GUARDIAN_NAV: NavItem[] = [
  { title: tKey('Home'), to: '/guardian', icon: HomeOutlined, exact: true },
  { title: tKey('Lesson program'), to: '/guardian/program', icon: CalendarMonthOutlined, exact: true },
  { title: tKey('Program proposals'), to: '/guardian/program-proposals', icon: HowToVoteOutlined },
  { title: tKey('Availability'), to: '/guardian/availability', icon: EventBusyOutlined },
  { title: tKey('Grades'), to: '/guardian/grades', icon: SchoolOutlined },
  { title: tKey('Attendance'), to: '/guardian/attendance', icon: FactCheckOutlined },
  { title: tKey('Student evaluations'), to: '/guardian/evaluations', icon: RateReviewOutlined },
  { title: tKey('Announcements'), to: '/guardian/announcements-list', icon: CampaignOutlined, match: '/guardian/announcements' },
  { title: tKey('Taught Materials'), to: '/guardian/taught-materials-list', icon: MenuBookOutlined, match: '/guardian/taught-materials' },
  { title: tKey('Change student'), to: '/student-select', icon: SwapHorizOutlined },
]

/** The items the user may see. */
export const allowedNav = (items: NavItem[], hasAuthority: (authority: string) => boolean) =>
  items.filter(item => !item.authorities || item.authorities.some(hasAuthority))

export function isNavActive(item: NavItem, pathname: string) {
  const path = pathname.replace(/\/$/, '') || '/'
  return item.exact ? path === item.to : [item.match ?? item.to].flat().some(prefix => path.startsWith(prefix))
}
