import { createFileRoute } from '@tanstack/react-router'
import Availability from '@/features/program/Availability'
import { tKey } from '@/lib/i18n'

export const Route = createFileRoute('/_staff/admin/availability')({
  staticData: { breadcrumb: tKey('Availability') },
  component: () => <Availability />,
})
