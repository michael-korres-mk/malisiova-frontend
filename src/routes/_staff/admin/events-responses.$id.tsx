import { createFileRoute } from '@tanstack/react-router'
import { EventResponses } from '@/features/events/Events'

export const Route = createFileRoute('/_staff/admin/events-responses/$id')({
  staticData: { breadcrumb: 'Response List' },
  component: Page,
})

function Page() {
  const { id } = Route.useParams()
  return <EventResponses key={id} id={id} />
}
