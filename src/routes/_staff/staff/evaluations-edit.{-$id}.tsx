import { createFileRoute } from '@tanstack/react-router'
import { EvaluationEdit } from '@/features/evaluations/StaffEvaluations'
import { evaluationSearchSchema } from '@/features/evaluations/search'
import { tKey } from '@/lib/i18n'

export const Route = createFileRoute('/_staff/staff/evaluations-edit/{-$id}')({
  validateSearch: evaluationSearchSchema,
  staticData: { breadcrumb: tKey('Student evaluations') },
  component: Page,
})

function Page() {
  const { id } = Route.useParams()
  const search = Route.useSearch()
  // A new key per record, so switching records starts from a fresh form.
  return <EvaluationEdit key={id ?? 'new'} id={id} search={search} />
}
