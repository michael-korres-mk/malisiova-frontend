import { createFileRoute } from '@tanstack/react-router'
import { EventsList } from '@/features/events/Events'
import { tKey } from '@/lib/i18n'
import { RIGHTS } from '@/lib/rights'

export const Route = createFileRoute('/_staff/admin/events-list')({
  staticData: { rights: RIGHTS.events, breadcrumb: tKey('Events') },
  component: () => <EventsList area="admin" />,
})
