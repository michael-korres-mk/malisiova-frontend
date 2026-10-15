import { createFileRoute, Outlet, redirect } from '@tanstack/react-router'
import { isStaff } from '@/lib/session'

/**
 * Pathless layout for staff-only screens. Guardians are sent home; the API enforces the real authorization.
 */
export const Route = createFileRoute('/_staff')({
  beforeLoad: () => {
    if (!isStaff()) throw redirect({ to: '/', replace: true })
  },
  component: Outlet,
})
