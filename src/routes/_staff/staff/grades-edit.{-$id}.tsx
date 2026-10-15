import { createFileRoute } from '@tanstack/react-router'
import { searchId, validateEntitySearch } from '@/components/entity/useEntityEditor'
import { GradeEdit, type GradeSearch } from '@/features/grades/StaffGrades'

export const Route = createFileRoute('/_staff/staff/grades-edit/{-$id}')({
  validateSearch: (search: Record<string, unknown>): GradeSearch => ({
    ...validateEntitySearch(search),
    department: searchId(search.department),
  }),
  staticData: { breadcrumb: 'Grades' },
  component: Page,
})

function Page() {
  const { id } = Route.useParams()
  const search = Route.useSearch()
  // A new key per test, so switching tests starts from a fresh form.
  return <GradeEdit key={id ?? 'new'} id={id} search={search} />
}
