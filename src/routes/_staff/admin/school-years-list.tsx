import { createFileRoute } from '@tanstack/react-router'
import { SchoolYearsList } from '@/features/organization/SchoolYears'
import { tKey } from '@/lib/i18n'
import { RIGHTS } from '@/lib/rights'

export const Route = createFileRoute('/_staff/admin/school-years-list')({
  staticData: { rights: RIGHTS.schoolYears, breadcrumb: tKey('School years') },
  component: () => <SchoolYearsList />,
})
