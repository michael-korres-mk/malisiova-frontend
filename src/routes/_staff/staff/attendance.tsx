import { createFileRoute } from '@tanstack/react-router'
import StaffAttendance from '@/features/attendance/StaffAttendance'

export const Route = createFileRoute('/_staff/staff/attendance')({
  staticData: { breadcrumb: 'Attendance' },
  component: () => <StaffAttendance />,
})
