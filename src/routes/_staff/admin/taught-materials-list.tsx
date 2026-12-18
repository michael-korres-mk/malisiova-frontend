import { createFileRoute } from '@tanstack/react-router'
import { MaterialsList } from '@/features/materials/TaughtMaterials'
import { materialsSearchSchema } from '@/features/materials/search'
import { tKey } from '@/lib/i18n'
import { RIGHTS } from '@/lib/rights'

export const Route = createFileRoute('/_staff/admin/taught-materials-list')({
  validateSearch: materialsSearchSchema,
  staticData: { rights: RIGHTS.taughtMaterials, breadcrumb: tKey('Taught Materials') },
  component: () => <MaterialsList area="admin" />,
})
