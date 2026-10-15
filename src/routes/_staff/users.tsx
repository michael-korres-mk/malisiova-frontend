import { createFileRoute } from '@tanstack/react-router'
import { UsersIntro } from '@/features/users/Users'

export const Route = createFileRoute('/_staff/users')({
  staticData: { breadcrumb: 'Users' },
  component: () => <UsersIntro />,
})
