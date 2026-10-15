import { createFileRoute } from '@tanstack/react-router'
import { EvaluationsList } from '@/features/evaluations/StaffEvaluations'

export const Route = createFileRoute('/_staff/staff/evaluations')({
  staticData: { breadcrumb: 'Student evaluations' },
  component: () => <EvaluationsList />,
})
