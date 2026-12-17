import { createFileRoute } from '@tanstack/react-router'
import ProgramSetup from '@/features/program/ProgramSetup'
import { tKey } from '@/lib/i18n'

export const Route = createFileRoute('/_staff/admin/program-setup')({
  staticData: { breadcrumb: tKey('Program setup') },
  component: () => <ProgramSetup />,
})
