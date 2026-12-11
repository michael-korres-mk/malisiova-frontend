import { useSearch } from '@tanstack/react-router'
import { useTranslation } from 'react-i18next'
import { useSession } from '@/lib/session'
import ResourceList from '@/components/records/ResourceList'
import RecordForm from '@/components/records/RecordForm'
import { modeOf, useRecordForm } from '@/components/records/useRecordForm'
import { evaluationsListSearchSchema, type EvaluationSearch } from './search'
import type { FieldConfig } from '@/components/records/types'
import { useDepartmentOptions, useLessonOptions, useStudentOptions, useSchoolYearFilter } from '@/features/academics/schoolOptions'
import { evaluationPayload, evaluationToForm, EVALUATION_MAX_LENGTH } from './types'
import EvaluationCard from './EvaluationCard'
import { tKey } from '@/lib/i18n'

/** Written evaluations of one student (class → student, kept in the URL), newest first, one page at a time. */
export function EvaluationsList() {
  const { t } = useTranslation()
  const { hasAuthority } = useSession()
  const canWrite = hasAuthority('evaluations_edit')
  const { schoolYear, department, student } = evaluationsListSearchSchema.parse(useSearch({ strict: false }))
  const departments = useDepartmentOptions(schoolYear)
  const yearFilter = useSchoolYearFilter()
  const students = useStudentOptions(department)

  return (
    <ResourceList
      className="mv-page"
      endpoint="v1/evaluations"
      title={t('Student evaluations')}
      description={t('Evaluations help')}
      layout="cards"
      renderCard={row => <EvaluationCard evaluation={row} staff />}
      filters={[
        yearFilter,
        { id: 'department', type: 'select', label: t('Class'), options: departments, required: true, autoSelect: true,
          emptyText: t('No classes available'), colSize: 4, resetWith: 'schoolYear' },
        { id: 'student', type: 'select', label: t('Student'), options: students.options, required: true, visibleWhen: 'department',
          emptyText: t('No students in this class'), colSize: 4 },
      ]}
      prompt={t('Select a student')}
      createLink={canWrite && student ? { to: '/staff/evaluations-edit/{-$id}', search: { mode: 'new', student, department } } : undefined}
      createTitle={tKey('New evaluation')}
      editLink={canWrite ? row => ({ to: '/staff/evaluations-edit/{-$id}', params: { id: String(row.id) }, search: { department } }) : undefined}
      allowDelete={canWrite}
      emptyText={t('No evaluations yet')}
    />
  )
}

/** Writes or edits one evaluation; it stays private to staff unless shared with the parents. */
export function EvaluationEdit({ id, search }: { id?: string; search: EvaluationSearch }) {
  const { t } = useTranslation()
  const mode = modeOf(id, search)
  const editor = useRecordForm({
    endpoint: 'v1/evaluations',
    id,
    initial: { studentId: search.student, groupId: search.department ?? null, periodLabel: '', lessonId: null, content: '', sharedWithGuardians: false },
    toForm: evaluationToForm,
    toRequest: evaluationPayload,
  })
  const record = editor.record
  const department = record.groupId ?? search.department
  const lessons = useLessonOptions(department ?? undefined)
  const students = useStudentOptions(department ?? undefined)
  const studentName = students.options.find(option => option.id === record.studentId)?.title ?? record.studentName
  // The group is fixed (the list's class, or the one the evaluation was written in); one of another year shows its own title.
  const groups = useDepartmentOptions()
  const groupOptions = groups.some(option => option.id === record.groupId) || record.groupId == null
    ? groups : [...groups, { id: record.groupId, title: record.department ?? String(record.groupId) }]

  const fields: FieldConfig[] = [
    { id: 'groupId', type: 'select', label: t('Class'), options: groupOptions, required: true, disabled: true, colSize: 6 },
    { id: 'periodLabel', type: 'text', label: t('Period (e.g. 1st term)'), required: true, maxLength: 100, colSize: 6 },
    { id: 'lessonId', type: 'select', label: t('Lesson (optional)'), options: lessons, colSize: 6 },
    { id: 'content', type: 'textarea', label: t('Evaluation'), required: true, rows: 4, maxLength: EVALUATION_MAX_LENGTH, counter: true },
    { id: 'sharedWithGuardians', type: 'switch', optionLabel: record.sharedWithGuardians ? t('Visible to parents') : t('Private (staff only)') },
  ]

  return (
    <RecordForm
      caption={t('Student evaluations')}
      heading={mode === 'new' ? t('New evaluation') : mode === 'edit' ? t('Edit evaluation') : t('Evaluation')}
      description={studentName}
      listLink={{ to: '/staff/evaluations', search: { department, student: record.studentId ?? search.student } }}
      mode={mode}
      editor={editor}
      groups={[{ fields }]}
      successMessage={tKey('Evaluation saved')}
    />
  )
}
