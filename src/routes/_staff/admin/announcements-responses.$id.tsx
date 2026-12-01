import { createFileRoute } from '@tanstack/react-router'
import { z } from 'zod'
import { flagParam } from '@/components/records/searchParams'
import { AnnouncementResponses } from '@/features/announcements/Announcements'
import { tKey } from '@/lib/i18n'

export const Route = createFileRoute('/_staff/admin/announcements-responses/$id')({
  /** Whether to list the parents who have (or have not) acknowledged. */
  validateSearch: z.object({ acknowledge: flagParam }),
  staticData: { breadcrumb: tKey('Responses') },
  component: Page,
})

function Page() {
  const { id } = Route.useParams()
  return <AnnouncementResponses key={id} id={id} />
}
