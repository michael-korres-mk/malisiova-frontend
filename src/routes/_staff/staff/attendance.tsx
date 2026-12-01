import { createFileRoute } from '@tanstack/react-router'
import StaffAttendance from '@/features/attendance/StaffAttendance'
import { attendanceSearchSchema } from '@/features/attendance/search'
import { tKey } from '@/lib/i18n'

export const Route = createFileRoute('/_staff/staff/attendance')({
  validateSearch: attendanceSearchSchema,
  staticData: { breadcrumb: tKey('Attendance') },
  component: () => <StaffAttendance />,
})
