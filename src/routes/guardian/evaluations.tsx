import { createFileRoute } from '@tanstack/react-router'
import { GuardianEvaluations } from '@/features/guardian/GuardianPages'
import { tKey } from '@/lib/i18n'

export const Route = createFileRoute('/guardian/evaluations')({
  staticData: { breadcrumb: tKey('Student evaluations') },
  component: () => <GuardianEvaluations />,
})
