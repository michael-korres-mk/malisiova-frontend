import { createFileRoute } from '@tanstack/react-router'
import StudentSelect from '@/features/guardian/StudentSelect'
import { tKey } from '@/lib/i18n'

export const Route = createFileRoute('/student-select')({
  staticData: { breadcrumb: tKey('Student Select') },
  component: () => <StudentSelect />,
})
