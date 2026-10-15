import { createFileRoute } from '@tanstack/react-router'
import { MaterialsList } from '@/features/materials/TaughtMaterials'

export const Route = createFileRoute('/_staff/admin/taught-materials-list')({
  staticData: { breadcrumb: 'Taught Materials' },
  component: () => <MaterialsList area="admin" />,
})
