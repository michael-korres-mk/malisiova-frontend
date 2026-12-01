import { createFileRoute } from '@tanstack/react-router'
import { UsersList } from '@/features/users/Users'
import { tKey } from '@/lib/i18n'

export const Route = createFileRoute('/_staff/users-list')({
  staticData: { breadcrumb: tKey('Users') },
  component: () => <UsersList />,
})
