import { createFileRoute } from '@tanstack/react-router'
import { GuardianGrades } from '@/features/guardian/GuardianPages'

export const Route = createFileRoute('/guardian/grades')({
  staticData: { breadcrumb: 'Grades' },
  component: () => <GuardianGrades />,
})
