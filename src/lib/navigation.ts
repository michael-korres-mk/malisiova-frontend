import type { SvgIconComponent } from '@mui/icons-material'
import HomeOutlined from '@mui/icons-material/HomeOutlined'
import FactCheckOutlined from '@mui/icons-material/FactCheckOutlined'
import SchoolOutlined from '@mui/icons-material/SchoolOutlined'
import RateReviewOutlined from '@mui/icons-material/RateReviewOutlined'
import CampaignOutlined from '@mui/icons-material/CampaignOutlined'
import MenuBookOutlined from '@mui/icons-material/MenuBookOutlined'
import SwapHorizOutlined from '@mui/icons-material/SwapHorizOutlined'
import type { StaticRoutePath } from './links'

export interface NavItem {
  /** Translation key. */
  title: string
  to: StaticRoutePath
  icon: SvgIconComponent
  /** Home is active only on its own address; a section also for the pages under it. */
  exact?: boolean
  /** Path prefix that marks the section as current (defaults to `to`). */
  match?: string
}

export const STAFF_NAV: NavItem[] = [
  { title: 'Home', to: '/admin', icon: HomeOutlined, exact: true },
  { title: 'Attendance', to: '/staff/attendance', icon: FactCheckOutlined },
  { title: 'Grades', to: '/staff/grades', icon: SchoolOutlined },
  { title: 'Student evaluations', to: '/staff/evaluations', icon: RateReviewOutlined },
  { title: 'Announcements', to: '/admin/announcements-list', icon: CampaignOutlined, match: '/admin/announcements' },
  { title: 'Taught Materials', to: '/admin/taught-materials-list', icon: MenuBookOutlined, match: '/admin/taught-materials' },
]

export const GUARDIAN_NAV: NavItem[] = [
  { title: 'Home', to: '/guardian', icon: HomeOutlined, exact: true },
  { title: 'Grades', to: '/guardian/grades', icon: SchoolOutlined },
  { title: 'Attendance', to: '/guardian/attendance', icon: FactCheckOutlined },
  { title: 'Student evaluations', to: '/guardian/evaluations', icon: RateReviewOutlined },
  { title: 'Announcements', to: '/guardian/announcements-list', icon: CampaignOutlined, match: '/guardian/announcements' },
  { title: 'Taught Materials', to: '/guardian/taught-materials-list', icon: MenuBookOutlined, match: '/guardian/taught-materials' },
  { title: 'Change student', to: '/student-select', icon: SwapHorizOutlined },
]

export function isNavActive(item: NavItem, pathname: string) {
  const path = pathname.replace(/\/$/, '') || '/'
  return item.exact ? path === item.to : path.startsWith(item.match ?? item.to)
}
