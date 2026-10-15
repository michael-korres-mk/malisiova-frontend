import { createFileRoute } from '@tanstack/react-router'
import { GuardianAttendance } from '@/features/guardian/GuardianPages'

export const Route = createFileRoute('/guardian/attendance')({
  staticData: { breadcrumb: 'Attendance' },
  component: () => <GuardianAttendance />,
})
