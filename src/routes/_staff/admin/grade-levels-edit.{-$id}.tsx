import { createFileRoute } from '@tanstack/react-router'
import { validateRecordSearch } from '@/components/records/searchParams'
import { GradeLevelEdit } from '@/features/organization/Lessons'
import { tKey } from '@/lib/i18n'
import { RIGHTS } from '@/lib/rights'

export const Route = createFileRoute('/_staff/admin/grade-levels-edit/{-$id}')({
  validateSearch: validateRecordSearch,
  staticData: { rights: RIGHTS.structure, breadcrumb: tKey('Grade levels') },
  component: Page,
})

function Page() {
  const { id } = Route.useParams()
  const search = Route.useSearch()
  // A new key per record, so switching records starts from a fresh form.
  return <GradeLevelEdit key={id ?? 'new'} id={id} search={search} />
}
