import { createFileRoute } from '@tanstack/react-router'
import { GuardianGrades } from '@/features/guardian/GuardianPages'
import { tKey } from '@/lib/i18n'
import { RIGHTS } from '@/lib/rights'

export const Route = createFileRoute('/guardian/grades')({
  staticData: { rights: RIGHTS.grades, breadcrumb: tKey('Grades') },
  component: () => <GuardianGrades />,
})
