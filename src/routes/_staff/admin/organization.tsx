import { createFileRoute } from '@tanstack/react-router'
import { OrganizationDashboard } from '@/features/dashboard/Dashboard'
import { tKey } from '@/lib/i18n'
import { ORGANIZATION_RIGHTS } from '@/lib/rights'

export const Route = createFileRoute('/_staff/admin/organization')({
  staticData: { rights: ORGANIZATION_RIGHTS, breadcrumb: tKey('Organization') },
  component: () => <OrganizationDashboard />,
})
