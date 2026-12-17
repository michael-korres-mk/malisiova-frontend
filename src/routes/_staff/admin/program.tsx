import { createFileRoute } from '@tanstack/react-router'
import ProgramCalendar from '@/features/program/ProgramCalendar'
import { programSearchSchema } from '@/features/program/search'
import { tKey } from '@/lib/i18n'

export const Route = createFileRoute('/_staff/admin/program')({
  validateSearch: programSearchSchema,
  staticData: { breadcrumb: tKey('Program') },
  component: () => <ProgramCalendar />,
})
