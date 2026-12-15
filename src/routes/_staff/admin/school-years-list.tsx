import { createFileRoute } from '@tanstack/react-router'
import { SchoolYearsList } from '@/features/organization/SchoolYears'
import { tKey } from '@/lib/i18n'

export const Route = createFileRoute('/_staff/admin/school-years-list')({
  staticData: { breadcrumb: tKey('School years') },
  component: () => <SchoolYearsList />,
})
