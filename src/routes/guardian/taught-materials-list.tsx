import { createFileRoute } from '@tanstack/react-router'
import { MaterialsList } from '@/features/materials/TaughtMaterials'

export const Route = createFileRoute('/guardian/taught-materials-list')({
  staticData: { breadcrumb: 'Taught Materials' },
  component: () => <MaterialsList area="guardian" />,
})
