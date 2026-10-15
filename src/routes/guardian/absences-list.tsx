import { createFileRoute, redirect } from '@tanstack/react-router'

// Old address of the absences page; attendance replaces it.
export const Route = createFileRoute('/guardian/absences-list')({
  beforeLoad: () => {
    throw redirect({ to: '/guardian/attendance', replace: true })
  },
})
