import { createFileRoute } from '@tanstack/react-router'
import Proposals from '@/features/program/Proposals'
import { tKey } from '@/lib/i18n'
import { RIGHTS } from '@/lib/rights'

export const Route = createFileRoute('/_staff/admin/program-proposals')({
  staticData: { rights: RIGHTS.programProposals, breadcrumb: tKey('Program proposals') },
  component: () => <Proposals />,
})
