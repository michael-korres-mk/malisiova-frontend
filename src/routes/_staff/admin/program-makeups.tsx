import { createFileRoute } from '@tanstack/react-router'
import MissingMakeups from '@/features/program/MissingMakeups'
import { tKey } from '@/lib/i18n'
import { RIGHTS } from '@/lib/rights'

export const Route = createFileRoute('/_staff/admin/program-makeups')({
  staticData: { rights: RIGHTS.programChanges, breadcrumb: tKey('Missing makeups') },
  component: () => <MissingMakeups />,
})
