import { createFileRoute } from '@tanstack/react-router'
import MaterialLists from '@/features/materials/MaterialLists'
import { materialListSearchSchema } from '@/features/materials/search'
import { tKey } from '@/lib/i18n'

export const Route = createFileRoute('/_staff/admin/material-lists')({
  validateSearch: materialListSearchSchema,
  staticData: { breadcrumb: tKey('Material lists') },
  component: () => <MaterialLists />,
})
