import { createFileRoute } from '@tanstack/react-router'
import Proposals from '@/features/program/Proposals'
import { tKey } from '@/lib/i18n'

export const Route = createFileRoute('/_staff/admin/program-proposals')({
  staticData: { breadcrumb: tKey('Program proposals') },
  component: () => <Proposals />,
})
