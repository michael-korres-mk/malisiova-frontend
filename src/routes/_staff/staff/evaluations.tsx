import { createFileRoute } from '@tanstack/react-router'
import { EvaluationsList } from '@/features/evaluations/StaffEvaluations'
import { evaluationsListSearchSchema } from '@/features/evaluations/search'
import { tKey } from '@/lib/i18n'

export const Route = createFileRoute('/_staff/staff/evaluations')({
  /** The class and student whose evaluations are listed. */
  validateSearch: evaluationsListSearchSchema,
  staticData: { breadcrumb: tKey('Student evaluations') },
  component: () => <EvaluationsList />,
})
