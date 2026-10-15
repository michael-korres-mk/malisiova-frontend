import { createFileRoute } from '@tanstack/react-router'
import { searchId, validateEntitySearch } from '@/components/entity/useEntityEditor'
import { EvaluationEdit, type EvaluationSearch } from '@/features/evaluations/StaffEvaluations'

export const Route = createFileRoute('/_staff/staff/evaluations-edit/{-$id}')({
  validateSearch: (search: Record<string, unknown>): EvaluationSearch => ({
    ...validateEntitySearch(search),
    student: searchId(search.student),
    department: searchId(search.department),
  }),
  staticData: { breadcrumb: 'Student evaluations' },
  component: Page,
})

function Page() {
  const { id } = Route.useParams()
  const search = Route.useSearch()
  // A new key per record, so switching records starts from a fresh form.
  return <EvaluationEdit key={id ?? 'new'} id={id} search={search} />
}
