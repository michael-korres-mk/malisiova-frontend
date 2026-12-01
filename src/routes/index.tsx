import { createFileRoute, redirect } from '@tanstack/react-router'
import { isStaff, session } from '@/lib/session'

// Entry point: staff go to their dashboard, parents first choose which child to view.
export const Route = createFileRoute('/')({
  beforeLoad: () => {
    if (isStaff()) throw redirect({ to: '/admin', replace: true })
    if (session.getState().student?.id) throw redirect({ to: '/guardian', replace: true })
    throw redirect({ to: '/student-select', replace: true })
  },
})
