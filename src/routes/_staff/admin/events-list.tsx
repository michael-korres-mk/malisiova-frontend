import { createFileRoute } from '@tanstack/react-router'
import { EventsList } from '@/features/events/Events'
import { tKey } from '@/lib/i18n'

export const Route = createFileRoute('/_staff/admin/events-list')({
  staticData: { breadcrumb: tKey('Events') },
  component: () => <EventsList area="admin" />,
})
