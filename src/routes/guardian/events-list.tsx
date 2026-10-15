import { createFileRoute } from '@tanstack/react-router'
import { EventsList } from '@/features/events/Events'

export const Route = createFileRoute('/guardian/events-list')({
  staticData: { breadcrumb: 'Events' },
  component: () => <EventsList area="guardian" />,
})
