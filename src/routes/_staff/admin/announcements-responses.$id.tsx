import { createFileRoute } from '@tanstack/react-router'
import { AnnouncementResponses } from '@/features/announcements/Announcements'

export const Route = createFileRoute('/_staff/admin/announcements-responses/$id')({
  staticData: { breadcrumb: 'Response List' },
  component: Page,
})

function Page() {
  const { id } = Route.useParams()
  return <AnnouncementResponses key={id} id={id} />
}
