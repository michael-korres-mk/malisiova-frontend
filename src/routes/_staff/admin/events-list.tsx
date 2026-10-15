import { createFileRoute } from '@tanstack/react-router'
import { EventsList } from '@/features/events/Events'

export const Route = createFileRoute('/_staff/admin/events-list')({
  staticData: { breadcrumb: 'Events' },
  component: () => <EventsList area="admin" />,
})
