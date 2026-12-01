import { createFileRoute } from '@tanstack/react-router'
import { MaterialsList } from '@/features/materials/TaughtMaterials'
import { materialsSearchSchema } from '@/features/materials/search'
import { tKey } from '@/lib/i18n'

export const Route = createFileRoute('/guardian/taught-materials-list')({
  validateSearch: materialsSearchSchema,
  staticData: { breadcrumb: tKey('Taught Materials') },
  component: () => <MaterialsList area="guardian" />,
})
