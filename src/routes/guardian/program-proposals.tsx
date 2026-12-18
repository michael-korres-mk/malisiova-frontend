import { createFileRoute } from '@tanstack/react-router'
import Proposals from '@/features/program/Proposals'
import { tKey } from '@/lib/i18n'
import { RIGHTS } from '@/lib/rights'

export const Route = createFileRoute('/guardian/program-proposals')({
  staticData: { rights: RIGHTS.guardianProgramProposals, breadcrumb: tKey('Program proposals') },
  component: () => <Proposals area="guardian" />,
})
