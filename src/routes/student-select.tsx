import { createFileRoute } from '@tanstack/react-router'
import StudentSelect from '@/features/guardian/StudentSelect'

export const Route = createFileRoute('/student-select')({
  staticData: { breadcrumb: 'Student Select' },
  component: () => <StudentSelect />,
})
