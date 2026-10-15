import { createFileRoute } from '@tanstack/react-router'
import { GuardianDashboard } from '@/features/dashboard/Dashboard'

export const Route = createFileRoute('/guardian/')({
  staticData: { home: true },
  component: () => <GuardianDashboard />,
})
