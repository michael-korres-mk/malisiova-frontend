import { createFileRoute } from '@tanstack/react-router'
import { StaffList } from '@/features/organization/Staff'
import { tKey } from '@/lib/i18n'
import { RIGHTS } from '@/lib/rights'

export const Route = createFileRoute('/_staff/admin/staff-list')({
  staticData: { rights: RIGHTS.users, breadcrumb: tKey('Staff') },
  component: () => <StaffList />,
})
