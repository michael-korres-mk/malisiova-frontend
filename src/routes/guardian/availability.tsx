import { createFileRoute } from '@tanstack/react-router'
import Availability from '@/features/program/Availability'
import { tKey } from '@/lib/i18n'
import { RIGHTS } from '@/lib/rights'

export const Route = createFileRoute('/guardian/availability')({
  staticData: { rights: RIGHTS.guardianAvailability, breadcrumb: tKey('Availability') },
  component: () => <Availability area="guardian" />,
})
