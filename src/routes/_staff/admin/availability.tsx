import { createFileRoute } from '@tanstack/react-router'
import Availability from '@/features/program/Availability'
import { tKey } from '@/lib/i18n'
import { RIGHTS } from '@/lib/rights'

export const Route = createFileRoute('/_staff/admin/availability')({
  staticData: { rights: RIGHTS.availability, breadcrumb: tKey('Availability') },
  component: () => <Availability />,
})
