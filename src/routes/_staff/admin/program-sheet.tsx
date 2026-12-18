import { createFileRoute } from '@tanstack/react-router'
import TimetableSheet from '@/features/program/TimetableSheet'
import { tKey } from '@/lib/i18n'

export const Route = createFileRoute('/_staff/admin/program-sheet')({
  staticData: { breadcrumb: tKey('Timetable sheet') },
  component: () => <TimetableSheet />,
})
