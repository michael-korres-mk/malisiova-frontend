import { createFileRoute } from '@tanstack/react-router'
import { GradeEdit } from '@/features/grades/StaffGrades'
import { gradeSearchSchema } from '@/features/grades/search'
import { tKey } from '@/lib/i18n'
import { RIGHTS } from '@/lib/rights'

export const Route = createFileRoute('/_staff/staff/grades-edit/{-$id}')({
  validateSearch: gradeSearchSchema,
  staticData: { rights: RIGHTS.grades, breadcrumb: tKey('Grades') },
  component: Page,
})

function Page() {
  const { id } = Route.useParams()
  const search = Route.useSearch()
  // A new key per test, so switching tests starts from a fresh form.
  return <GradeEdit key={id ?? 'new'} id={id} search={search} />
}
