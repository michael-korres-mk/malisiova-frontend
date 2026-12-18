import { createFileRoute } from '@tanstack/react-router'
import { UsersList } from '@/features/users/Users'
import { tKey } from '@/lib/i18n'
import { RIGHTS } from '@/lib/rights'

export const Route = createFileRoute('/_staff/users-list')({
  staticData: { rights: RIGHTS.users, breadcrumb: tKey('Users') },
  component: () => <UsersList />,
})
