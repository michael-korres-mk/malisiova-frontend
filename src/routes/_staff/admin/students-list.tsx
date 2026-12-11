import { createFileRoute } from '@tanstack/react-router'
import { StudentsList } from '@/features/organization/Students'
import { studentsListSearchSchema } from '@/features/organization/search'
import { tKey } from '@/lib/i18n'

export const Route = createFileRoute('/_staff/admin/students-list')({
  validateSearch: studentsListSearchSchema,
  staticData: { breadcrumb: tKey('Students') },
  component: () => <StudentsList />,
})
