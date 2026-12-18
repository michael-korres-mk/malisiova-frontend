import { createFileRoute } from '@tanstack/react-router'
import { validateRecordSearch } from '@/components/records/searchParams'
import { StaffEdit } from '@/features/organization/Staff'
import { tKey } from '@/lib/i18n'
import { RIGHTS } from '@/lib/rights'

export const Route = createFileRoute('/_staff/admin/staff-edit/{-$id}')({
  validateSearch: validateRecordSearch,
  staticData: { rights: RIGHTS.users, breadcrumb: tKey('Staff') },
  component: Page,
})

function Page() {
  const { id } = Route.useParams()
  const search = Route.useSearch()
  // A new key per record, so switching records starts from a fresh form.
  return <StaffEdit key={id ?? 'new'} id={id} search={search} />
}
