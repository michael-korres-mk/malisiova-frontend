import { createFileRoute } from '@tanstack/react-router'
import { validateRecordSearch } from '@/components/records/searchParams'
import { MaterialEdit } from '@/features/materials/TaughtMaterials'
import { tKey } from '@/lib/i18n'

export const Route = createFileRoute('/_staff/admin/taught-materials-edit/{-$id}')({
  validateSearch: validateRecordSearch,
  staticData: { breadcrumb: tKey('Taught Material') },
  component: Page,
})

function Page() {
  const { id } = Route.useParams()
  const search = Route.useSearch()
  // A new key per record, so switching records starts from a fresh form.
  return <MaterialEdit key={id ?? 'new'} area="admin" id={id} search={search} />
}
