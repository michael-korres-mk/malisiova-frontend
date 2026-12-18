import { createFileRoute } from '@tanstack/react-router'
import { z } from 'zod'
import { flagParam } from '@/components/records/searchParams'
import { EventResponses } from '@/features/events/Events'
import { tKey } from '@/lib/i18n'
import { RIGHTS } from '@/lib/rights'

export const Route = createFileRoute('/_staff/admin/events-responses/$id')({
  /** Whether to list the parents who have (or have not) acknowledged. */
  validateSearch: z.object({ acknowledge: flagParam }),
  staticData: { rights: RIGHTS.events, breadcrumb: tKey('Responses') },
  component: Page,
})

function Page() {
  const { id } = Route.useParams()
  return <EventResponses key={id} id={id} />
}
