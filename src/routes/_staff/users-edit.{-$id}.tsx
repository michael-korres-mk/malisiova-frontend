import { createFileRoute } from '@tanstack/react-router'
import { validateEntitySearch } from '@/components/entity/useEntityEditor'
import { UserEdit } from '@/features/users/Users'

export const Route = createFileRoute('/_staff/users-edit/{-$id}')({
  validateSearch: validateEntitySearch,
  staticData: { breadcrumb: 'Users' },
  component: Page,
})

function Page() {
  const { id } = Route.useParams()
  const search = Route.useSearch()
  // A new key per record, so switching records starts from a fresh form.
  return <UserEdit key={id ?? 'new'} id={id} search={search} />
}
