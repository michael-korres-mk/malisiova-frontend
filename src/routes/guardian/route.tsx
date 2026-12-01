import { createFileRoute, Outlet, redirect } from '@tanstack/react-router'
import { session } from '@/lib/session'

/** Every parent screen is about one child: choose it first. */
export const Route = createFileRoute('/guardian')({
  beforeLoad: () => {
    if (!session.getState().student?.id) throw redirect({ to: '/student-select', replace: true })
  },
  component: Outlet,
})
