import { createFileRoute } from '@tanstack/react-router'
import CalendarScreen from '@/features/office/CalendarScreen'
import { calendarSearchSchema } from '@/features/office/search'
import { tKey } from '@/lib/i18n'
import { RIGHTS } from '@/lib/rights'

export const Route = createFileRoute('/_staff/office/calendar')({
  validateSearch: calendarSearchSchema,
  staticData: { rights: RIGHTS.calendar, breadcrumb: tKey('Calendar') },
  component: () => <CalendarScreen />,
})
