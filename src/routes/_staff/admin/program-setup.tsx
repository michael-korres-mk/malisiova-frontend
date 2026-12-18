import { createFileRoute } from '@tanstack/react-router'
import ProgramSetup from '@/features/program/ProgramSetup'
import { tKey } from '@/lib/i18n'
import { RIGHTS } from '@/lib/rights'

export const Route = createFileRoute('/_staff/admin/program-setup')({
  staticData: { rights: RIGHTS.programSetup, breadcrumb: tKey('Program setup') },
  component: () => <ProgramSetup />,
})
