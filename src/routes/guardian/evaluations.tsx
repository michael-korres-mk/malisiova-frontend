import { createFileRoute } from '@tanstack/react-router'
import { GuardianEvaluations } from '@/features/guardian/GuardianPages'
import { tKey } from '@/lib/i18n'
import { RIGHTS } from '@/lib/rights'

export const Route = createFileRoute('/guardian/evaluations')({
  staticData: { rights: RIGHTS.evaluations, breadcrumb: tKey('Student evaluations') },
  component: () => <GuardianEvaluations />,
})
