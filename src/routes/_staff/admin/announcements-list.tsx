import { createFileRoute } from '@tanstack/react-router'
import { AnnouncementsList } from '@/features/announcements/Announcements'
import { tKey } from '@/lib/i18n'
import { RIGHTS } from '@/lib/rights'

export const Route = createFileRoute('/_staff/admin/announcements-list')({
  staticData: { rights: RIGHTS.announcements, breadcrumb: tKey('Announcements') },
  component: () => <AnnouncementsList area="admin" />,
})
