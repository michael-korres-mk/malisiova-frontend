import { createFileRoute, Outlet, redirect } from '@tanstack/react-router'
import { session } from '@/lib/session'
import { requireRouteRights } from '@/lib/access'
import { AreaError } from '@/components/layout/NotAllowed'

/** Every parent screen is about one child: choose it first. A page needs its right too (SEC-NAV-001). */
export const Route = createFileRoute('/guardian')({
  beforeLoad: ({ matches }) => {
    if (!session.getState().student?.id) throw redirect({ to: '/student-select', replace: true })
    requireRouteRights(matches)
  },
  errorComponent: AreaError,
  component: Outlet,
})
