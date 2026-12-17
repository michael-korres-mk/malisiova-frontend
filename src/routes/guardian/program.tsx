import { createFileRoute } from '@tanstack/react-router'
import ProgramCalendar from '@/features/program/ProgramCalendar'
import { programSearchSchema } from '@/features/program/search'
import { tKey } from '@/lib/i18n'

export const Route = createFileRoute('/guardian/program')({
  validateSearch: programSearchSchema,
  staticData: { breadcrumb: tKey('Lesson program') },
  component: () => <ProgramCalendar area="guardian" />,
})
