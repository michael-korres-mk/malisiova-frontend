import { createFileRoute } from '@tanstack/react-router'
import ProgramCalendar from '@/features/program/ProgramCalendar'
import { programSearchSchema } from '@/features/program/search'
import { tKey } from '@/lib/i18n'
import { RIGHTS } from '@/lib/rights'

export const Route = createFileRoute('/guardian/program')({
  validateSearch: programSearchSchema,
  staticData: { rights: RIGHTS.program, breadcrumb: tKey('Lesson program') },
  component: () => <ProgramCalendar area="guardian" />,
})
