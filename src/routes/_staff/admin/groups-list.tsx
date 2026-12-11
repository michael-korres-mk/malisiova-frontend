import { createFileRoute } from '@tanstack/react-router'
import { GroupsList } from '@/features/organization/Groups'
import { groupsListSearchSchema } from '@/features/organization/search'
import { tKey } from '@/lib/i18n'

export const Route = createFileRoute('/_staff/admin/groups-list')({
  validateSearch: groupsListSearchSchema,
  staticData: { breadcrumb: tKey('Groups') },
  component: () => <GroupsList />,
})
