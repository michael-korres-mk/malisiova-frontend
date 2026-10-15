import { createFileRoute } from '@tanstack/react-router'
import { GradesList } from '@/features/grades/StaffGrades'

export const Route = createFileRoute('/_staff/staff/grades')({
  staticData: { breadcrumb: 'Grades' },
  component: () => <GradesList />,
})
