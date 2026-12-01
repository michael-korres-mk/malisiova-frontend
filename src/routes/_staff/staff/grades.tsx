import { createFileRoute } from '@tanstack/react-router'
import { GradesList } from '@/features/grades/StaffGrades'
import { gradesListSearchSchema } from '@/features/grades/search'
import { tKey } from '@/lib/i18n'

export const Route = createFileRoute('/_staff/staff/grades')({
  /** The class whose tests are listed. */
  validateSearch: gradesListSearchSchema,
  staticData: { breadcrumb: tKey('Grades') },
  component: () => <GradesList />,
})
