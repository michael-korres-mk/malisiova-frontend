import { createFileRoute } from '@tanstack/react-router'
import { validateRecordSearch } from '@/components/records/searchParams'
import { StudentEdit } from '@/features/organization/Students'
import { tKey } from '@/lib/i18n'
import { RIGHTS } from '@/lib/rights'

export const Route = createFileRoute('/_staff/admin/students-edit/{-$id}')({
  validateSearch: validateRecordSearch,
  staticData: { rights: RIGHTS.students, breadcrumb: tKey('Students') },
  component: Page,
})

function Page() {
  const { id } = Route.useParams()
  const search = Route.useSearch()
  // A new key per record, so switching records starts from a fresh form.
  return <StudentEdit key={id ?? 'new'} id={id} search={search} />
}
