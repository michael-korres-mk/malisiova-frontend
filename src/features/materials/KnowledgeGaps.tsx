import { useSearch } from '@tanstack/react-router'
import { useTranslation } from 'react-i18next'
import ResourceList from '@/components/records/ResourceList'
import { useDepartmentOptions, useLessonOptions } from '@/features/academics/schoolOptions'
import { gapsSearchSchema } from './search'

/** Items students missed and have not caught up yet (CUR-GAP-001), for the secretariat (decision 74). */
export default function KnowledgeGaps() {
  const { t } = useTranslation()
  const { groupId } = gapsSearchSchema.parse(useSearch({ strict: false }))
  const groups = useDepartmentOptions()
  const lessons = useLessonOptions(groupId)
  return (
    <ResourceList
      className="mv-page"
      endpoint="knowledge-gaps"
      path="v1/materials/gaps"
      paged={false}
      title={t('Knowledge gaps')}
      description={t('Knowledge gaps help')}
      backLink={{ to: '/admin' }}
      filters={[
        { id: 'status', type: 'select', label: t('Status'), colSize: 4, clearable: true,
          options: [{ id: 'OPEN', title: t('Open') }, { id: 'CLOSED', title: t('Closed') }] },
        { id: 'groupId', type: 'select', label: t('Class'), options: groups, colSize: 4 },
        { id: 'lessonId', type: 'select', label: t('Lesson'), options: lessons, colSize: 4, resetWith: 'groupId' },
      ]}
      columns={[
        { key: 'student.title', title: t('Student') },
        { key: 'item.path', title: t('Material item'), sortable: false },
        { key: 'lesson.title', title: t('Lesson') },
        { key: 'group.title', title: t('Department') },
        { key: 'missedDate', title: t('Missed on'), format: 'date' },
        { key: 'status', title: t('Status'),
          format: value => <span className={`mv-status ${value === 'OPEN' ? 'mv-status--absent' : 'mv-status--present'}`}>
            {value === 'OPEN' ? t('Open') : t('Closed')}</span> },
        { key: 'closedByDate', title: t('Caught up on'), format: 'date' },
      ]}
      defaultSort={{ key: 'missedDate', order: 'desc' }}
      emptyText={t('No knowledge gaps')}
    />
  )
}
