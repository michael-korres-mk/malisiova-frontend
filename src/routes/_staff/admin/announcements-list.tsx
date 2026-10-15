import { createFileRoute } from '@tanstack/react-router'
import { AnnouncementsList } from '@/features/announcements/Announcements'

export const Route = createFileRoute('/_staff/admin/announcements-list')({
  staticData: { breadcrumb: 'Announcements' },
  component: () => <AnnouncementsList area="admin" />,
})
