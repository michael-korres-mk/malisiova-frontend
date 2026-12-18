import { createFileRoute } from '@tanstack/react-router'
import { GradeLevelsList } from '@/features/organization/Lessons'
import { tKey } from '@/lib/i18n'
import { RIGHTS } from '@/lib/rights'

export const Route = createFileRoute('/_staff/admin/grade-levels-list')({
  staticData: { rights: RIGHTS.structure, breadcrumb: tKey('Grade levels') },
  component: () => <GradeLevelsList />,
})
