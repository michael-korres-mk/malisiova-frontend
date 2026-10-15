import { createFileRoute, redirect } from '@tanstack/react-router'

// The old "curriculum" placeholder pages: taught materials replace them.
export const Route = createFileRoute('/_staff/curriculum')({
  beforeLoad: () => {
    throw redirect({ to: '/admin/taught-materials-list', replace: true })
  },
})
