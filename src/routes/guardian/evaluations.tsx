import { createFileRoute } from '@tanstack/react-router'
import { GuardianEvaluations } from '@/features/guardian/GuardianPages'

export const Route = createFileRoute('/guardian/evaluations')({
  staticData: { breadcrumb: 'Student evaluations' },
  component: () => <GuardianEvaluations />,
})
