import { createFileRoute } from '@tanstack/react-router'
import { GuardianGrades } from '@/features/guardian/GuardianPages'
import { tKey } from '@/lib/i18n'

export const Route = createFileRoute('/guardian/grades')({
  staticData: { breadcrumb: tKey('Grades') },
  component: () => <GuardianGrades />,
})
