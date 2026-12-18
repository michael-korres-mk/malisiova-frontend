import { createFileRoute } from '@tanstack/react-router'
import { EventsList } from '@/features/events/Events'
import { tKey } from '@/lib/i18n'
import { RIGHTS } from '@/lib/rights'

export const Route = createFileRoute('/guardian/events-list')({
  staticData: { rights: RIGHTS.events, breadcrumb: tKey('Events') },
  component: () => <EventsList area="guardian" />,
})
