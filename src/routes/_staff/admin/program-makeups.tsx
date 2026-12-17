import { createFileRoute } from '@tanstack/react-router'
import MissingMakeups from '@/features/program/MissingMakeups'
import { tKey } from '@/lib/i18n'

export const Route = createFileRoute('/_staff/admin/program-makeups')({
  staticData: { breadcrumb: tKey('Missing makeups') },
  component: () => <MissingMakeups />,
})
