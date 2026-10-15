import { useTranslation } from 'react-i18next'
import { useSession } from '@/lib/session'
import EntityList from '@/components/entity/EntityList'
import EntityPage from '@/components/entity/EntityPage'
import { useRememberedState } from '@/components/entity/listMemory'
import { useEntityEditor, modeOf, type EntitySearch } from '@/components/entity/useEntityEditor'
import type { Entity, FieldConfig } from '@/components/entity/types'
import { useDepartmentOptions, useLessonOptions, useStudentOptions } from '@/features/academics/schoolOptions'
import { evaluationPayload, EVALUATION_MAX_LENGTH } from './types'
import EvaluationCard from './EvaluationCard'

/** Written evaluations of one student (class → student), newest first, one page at a time. */
export function EvaluationsList() {
  const { t } = useTranslation()
  const { hasAuthority } = useSession()
  const canWrite = hasAuthority('evaluations_edit')
  const [filters, setFilters] = useRememberedState<Entity>('staff-evaluations', {})
  const departments = useDepartmentOptions()
  const students = useStudentOptions(filters.department ?? undefined)
  const department: number | undefined = filters.department ?? undefined
  const student: number | undefined = filters.student ?? undefined

  return (
    <EntityList
      className="mv-page"
      endpoint="evaluations"
      title={t('Student evaluations')}
      description={t('Evaluations help')}
      layout="cards"
      renderCard={row => <EvaluationCard evaluation={row} staff />}
      filters={[
        { id: 'department', type: 'select', label: t('Class'), options: departments, required: true, autoSelect: true,
          noDataText: t('No classes available'), colSize: 6 },
        { id: 'student', type: 'select', label: t('Student'), options: students.options, required: true, dependency: 'department',
          noDataText: t('No students in this class'), colSize: 6 },
      ]}
      filterValues={filters}
      onFiltersChange={setFilters}
      prompt={t('Select a student')}
      createLink={canWrite && student ? { to: '/staff/evaluations-edit/{-$id}', search: { insert: true, student, department } } : undefined}
      createTitle="New evaluation"
      editLink={canWrite ? row => ({ to: '/staff/evaluations-edit/{-$id}', params: { id: String(row.id) }, search: { department } }) : undefined}
      allowDelete={canWrite}
      emptyText={t('No evaluations yet')}
    />
  )
}

export interface EvaluationSearch extends EntitySearch {
  student?: number
  department?: number
}

/** Writes or edits one evaluation; it stays private to staff unless shared with the parents. */
export function EvaluationEdit({ id, search }: { id?: string; search: EvaluationSearch }) {
  const { t } = useTranslation()
  const mode = modeOf(id, search)
  const editor = useEntityEditor({
    endpoint: 'evaluations',
    id,
    initial: { studentId: search.student, periodLabel: '', lessonId: null, content: '', sharedWithGuardians: false },
    dataTransformation: evaluationPayload,
  })
  const entity = editor.entity
  const department = search.department ?? entity.departmentId
  const lessons = useLessonOptions(department ?? undefined)
  const students = useStudentOptions(department ?? undefined)
  const studentName = students.options.find(option => option.id === entity.studentId)?.title

  const fields: FieldConfig[] = [
    { id: 'periodLabel', type: 'text', label: t('Period (e.g. 1st term)'), required: true, maxLength: 100, colSize: 6 },
    { id: 'lessonId', type: 'select', label: t('Lesson (optional)'), options: lessons, colSize: 6 },
    { id: 'content', type: 'textarea', label: t('Evaluation'), required: true, rows: 4, maxLength: EVALUATION_MAX_LENGTH, counter: true },
    { id: 'sharedWithGuardians', type: 'switch', optionLabel: entity.sharedWithGuardians ? t('Visible to parents') : t('Private (staff only)') },
  ]

  return (
    <EntityPage
      caption={t('Student evaluations')}
      heading={mode === 'insert' ? t('New evaluation') : mode === 'edit' ? t('Edit evaluation') : t('Evaluation')}
      description={studentName}
      listLink={{ to: '/staff/evaluations' }}
      mode={mode}
      editor={editor}
      sections={[{ fields }]}
      successMessage="Evaluation saved"
    />
  )
}
