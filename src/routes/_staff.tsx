import { createFileRoute, Outlet, redirect } from '@tanstack/react-router'
import { isStaff } from '@/lib/session'
import { requireRouteRights } from '@/lib/access'
import { AreaError } from '@/components/layout/NotAllowed'

/**
 * Pathless layout for staff-only screens. Guardians are sent home; a staff member without the right a page needs sees
 * "not allowed" in its place (SEC-NAV-001). The API enforces the real authorization.
 */
export const Route = createFileRoute('/_staff')({
  beforeLoad: ({ matches }) => {
    if (!isStaff()) throw redirect({ to: '/', replace: true })
    requireRouteRights(matches)
  },
  errorComponent: AreaError,
  component: Outlet,
})
