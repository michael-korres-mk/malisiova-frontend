import { createFileRoute } from '@tanstack/react-router'
import { validateEntitySearch } from '@/components/entity/useEntityEditor'
import { EventEdit } from '@/features/events/Events'

export const Route = createFileRoute('/guardian/events-edit/{-$id}')({
  validateSearch: validateEntitySearch,
  staticData: { breadcrumb: 'Events' },
  component: Page,
})

function Page() {
  const { id } = Route.useParams()
  const search = Route.useSearch()
  // A new key per record, so switching records starts from a fresh form.
  return <EventEdit key={id ?? 'new'} area="guardian" id={id} search={search} />
}
