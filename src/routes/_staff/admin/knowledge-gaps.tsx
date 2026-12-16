import { createFileRoute } from '@tanstack/react-router'
import KnowledgeGaps from '@/features/materials/KnowledgeGaps'
import { gapsSearchSchema } from '@/features/materials/search'
import { tKey } from '@/lib/i18n'

export const Route = createFileRoute('/_staff/admin/knowledge-gaps')({
  validateSearch: gapsSearchSchema,
  staticData: { breadcrumb: tKey('Knowledge gaps') },
  component: () => <KnowledgeGaps />,
})
