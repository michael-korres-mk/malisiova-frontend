import { createFileRoute } from '@tanstack/react-router'
import { LessonsList } from '@/features/organization/Lessons'
import { tKey } from '@/lib/i18n'

export const Route = createFileRoute('/_staff/admin/lessons-list')({
  staticData: { breadcrumb: tKey('Lessons') },
  component: () => <LessonsList />,
})
