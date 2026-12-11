import { createFileRoute } from '@tanstack/react-router'
import { GradeLevelsList } from '@/features/organization/Lessons'
import { tKey } from '@/lib/i18n'

export const Route = createFileRoute('/_staff/admin/grade-levels-list')({
  staticData: { breadcrumb: tKey('Grade levels') },
  component: () => <GradeLevelsList />,
})
