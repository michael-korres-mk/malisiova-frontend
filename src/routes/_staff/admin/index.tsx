import { createFileRoute } from '@tanstack/react-router'
import { StaffDashboard } from '@/features/dashboard/Dashboard'

export const Route = createFileRoute('/_staff/admin/')({
  staticData: { home: true },
  component: () => <StaffDashboard />,
})
