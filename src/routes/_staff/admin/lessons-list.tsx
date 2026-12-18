import { createFileRoute } from '@tanstack/react-router'
import { LessonsList } from '@/features/organization/Lessons'
import { tKey } from '@/lib/i18n'
import { RIGHTS } from '@/lib/rights'

export const Route = createFileRoute('/_staff/admin/lessons-list')({
  staticData: { rights: RIGHTS.structure, breadcrumb: tKey('Lessons') },
  component: () => <LessonsList />,
})
