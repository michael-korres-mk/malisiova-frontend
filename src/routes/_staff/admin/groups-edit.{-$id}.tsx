import { createFileRoute } from '@tanstack/react-router'
import { groupSearchSchema } from '@/features/organization/search'
import { GroupEdit } from '@/features/organization/Groups'
import { tKey } from '@/lib/i18n'
import { RIGHTS } from '@/lib/rights'

export const Route = createFileRoute('/_staff/admin/groups-edit/{-$id}')({
  validateSearch: groupSearchSchema,
  staticData: { rights: RIGHTS.structure, breadcrumb: tKey('Groups') },
  component: Page,
})

function Page() {
  const { id } = Route.useParams()
  const search = Route.useSearch()
  // A new key per record, so switching records starts from a fresh form.
  return <GroupEdit key={id ?? 'new'} id={id} search={search} />
}
