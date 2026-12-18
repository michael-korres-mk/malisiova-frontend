import { createFileRoute } from '@tanstack/react-router'
import ChangeHistory from '@/features/program/ChangeHistory'
import { changesSearchSchema } from '@/features/program/search'
import { tKey } from '@/lib/i18n'
import { RIGHTS } from '@/lib/rights'

export const Route = createFileRoute('/_staff/admin/program-changes')({
  validateSearch: changesSearchSchema,
  staticData: { rights: RIGHTS.programChanges, breadcrumb: tKey('Program changes') },
  component: () => <ChangeHistory />,
})
