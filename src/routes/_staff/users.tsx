import { createFileRoute } from '@tanstack/react-router'
import { UsersIntro } from '@/features/users/Users'
import { tKey } from '@/lib/i18n'

export const Route = createFileRoute('/_staff/users')({
  staticData: { breadcrumb: tKey('Users') },
  component: () => <UsersIntro />,
})
