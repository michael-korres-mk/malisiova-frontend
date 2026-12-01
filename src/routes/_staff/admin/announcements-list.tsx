import { createFileRoute } from '@tanstack/react-router'
import { AnnouncementsList } from '@/features/announcements/Announcements'
import { tKey } from '@/lib/i18n'

export const Route = createFileRoute('/_staff/admin/announcements-list')({
  staticData: { breadcrumb: tKey('Announcements') },
  component: () => <AnnouncementsList area="admin" />,
})
