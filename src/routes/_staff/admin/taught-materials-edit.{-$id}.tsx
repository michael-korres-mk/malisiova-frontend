import { createFileRoute } from '@tanstack/react-router'
import { validateEntitySearch } from '@/components/entity/useEntityEditor'
import { MaterialEdit } from '@/features/materials/TaughtMaterials'

export const Route = createFileRoute('/_staff/admin/taught-materials-edit/{-$id}')({
  validateSearch: validateEntitySearch,
  staticData: { breadcrumb: 'Taught Material' },
  component: Page,
})

function Page() {
  const { id } = Route.useParams()
  const search = Route.useSearch()
  // A new key per record, so switching records starts from a fresh form.
  return <MaterialEdit key={id ?? 'new'} area="admin" id={id} search={search} />
}
