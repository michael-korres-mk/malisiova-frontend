import { createFileRoute } from '@tanstack/react-router'
import { OrganizationDashboard } from '@/features/dashboard/Dashboard'
import { tKey } from '@/lib/i18n'

export const Route = createFileRoute('/_staff/admin/organization')({
  staticData: { breadcrumb: tKey('Organisation') },
  component: () => <OrganizationDashboard />,
})
