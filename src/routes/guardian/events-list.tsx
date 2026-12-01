import { createFileRoute } from '@tanstack/react-router'
import { EventsList } from '@/features/events/Events'
import { tKey } from '@/lib/i18n'

export const Route = createFileRoute('/guardian/events-list')({
  staticData: { breadcrumb: tKey('Events') },
  component: () => <EventsList area="guardian" />,
})
