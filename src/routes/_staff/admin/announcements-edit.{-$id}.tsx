import { createFileRoute } from '@tanstack/react-router'
import { validateEntitySearch } from '@/components/entity/useEntityEditor'
import { AnnouncementEdit } from '@/features/announcements/Announcements'

export const Route = createFileRoute('/_staff/admin/announcements-edit/{-$id}')({
  validateSearch: validateEntitySearch,
  staticData: { breadcrumb: 'Announcement' },
  component: Page,
})

function Page() {
  const { id } = Route.useParams()
  const search = Route.useSearch()
  // A new key per record, so switching records starts from a fresh form.
  return <AnnouncementEdit key={id ?? 'new'} area="admin" id={id} search={search} />
}
