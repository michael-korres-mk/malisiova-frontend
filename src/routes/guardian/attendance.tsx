import { createFileRoute } from '@tanstack/react-router'
import { GuardianAttendance } from '@/features/guardian/GuardianPages'
import { tKey } from '@/lib/i18n'
import { RIGHTS } from '@/lib/rights'

export const Route = createFileRoute('/guardian/attendance')({
  staticData: { rights: RIGHTS.attendance, breadcrumb: tKey('Attendance') },
  component: () => <GuardianAttendance />,
})
