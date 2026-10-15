import { createFileRoute } from '@tanstack/react-router'
import { UsersList } from '@/features/users/Users'

export const Route = createFileRoute('/_staff/users-list')({
  staticData: { breadcrumb: 'Users' },
  component: () => <UsersList />,
})
