import { createFileRoute } from '@tanstack/react-router'
import StaffAttendance from '@/features/attendance/StaffAttendance'
import { attendanceSearchSchema } from '@/features/attendance/search'
import { tKey } from '@/lib/i18n'
import { RIGHTS } from '@/lib/rights'

export const Route = createFileRoute('/_staff/staff/attendance')({
  validateSearch: attendanceSearchSchema,
  staticData: { rights: RIGHTS.attendance, breadcrumb: tKey('Attendance') },
  component: () => <StaffAttendance />,
})
