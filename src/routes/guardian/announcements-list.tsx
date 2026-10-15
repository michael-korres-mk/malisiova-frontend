import { createFileRoute } from '@tanstack/react-router'
import { AnnouncementsList } from '@/features/announcements/Announcements'

export const Route = createFileRoute('/guardian/announcements-list')({
  staticData: { breadcrumb: 'Announcements' },
  component: () => <AnnouncementsList area="guardian" />,
})
