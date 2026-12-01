import { createFileRoute } from '@tanstack/react-router'
import { GuardianAttendance } from '@/features/guardian/GuardianPages'
import { tKey } from '@/lib/i18n'

export const Route = createFileRoute('/guardian/attendance')({
  staticData: { breadcrumb: tKey('Attendance') },
  component: () => <GuardianAttendance />,
})
