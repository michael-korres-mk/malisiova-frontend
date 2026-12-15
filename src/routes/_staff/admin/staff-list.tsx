import { createFileRoute } from '@tanstack/react-router'
import { StaffList } from '@/features/organization/Staff'
import { tKey } from '@/lib/i18n'

export const Route = createFileRoute('/_staff/admin/staff-list')({
  staticData: { breadcrumb: tKey('Staff') },
  component: () => <StaffList />,
})
