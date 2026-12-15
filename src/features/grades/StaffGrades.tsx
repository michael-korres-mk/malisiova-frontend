import { useSearch } from '@tanstack/react-router'
import { useTranslation } from 'react-i18next'
import { isoDateTimeLocal } from '@/lib/format'
import { useLookup } from '@/lib/lookups'
import { MAX_PDF_BYTES } from '@/lib/files'
import ResourceList from '@/components/records/ResourceList'
import RecordForm from '@/components/records/RecordForm'
import { modeOf, useRecordForm } from '@/components/records/useRecordForm'
import { gradesListSearchSchema, type GradeSearch } from './search'
import type { RecordData, FieldConfig, GroupConfig } from '@/components/records/types'
import { useDepartmentOptions, useLessonOptions, useSchoolYearFilter } from '@/features/academics/schoolOptions'
import { GRADE_PATTERN, loadTest, testPayload, type GradeRow } from './grades'
import { tKey } from '@/lib/i18n'

/**
 * The tests of a class, newest first: drafts continue in the editor, published ones open read-only. The class is
 * kept in the URL (?department=…).
 */
export function GradesList() {
  const { t } = useTranslation()
  const { schoolYear, department } = gradesListSearchSchema.parse(useSearch({ strict: false }))
  const departments = useDepartmentOptions(schoolYear)
  const yearFilter = useSchoolYearFilter()
  const editor = (row: RecordData, view: boolean) => ({
    to: '/staff/grades-edit/{-$id}' as const,
    params: { id: String(row.id) },
    search: { mode: view ? 'view' as const : undefined, department },
  })

  return (
    <ResourceList
      className="mv-page"
      endpoint="assessments"
      title={t('Grades')}
      description={t('Grades help')}
      filters={[{ ...yearFilter, colSize: 6 }, {
        id: 'department', type: 'select', label: t('Class'), options: departments, required: true, autoSelect: true,
        emptyText: t('No classes available'), colSize: 6, resetWith: 'schoolYear',
      }]}
      prompt={t('Select a class')}
      createLink={department ? { to: '/staff/grades-edit/{-$id}', search: { mode: 'new', department } } : undefined}
      createTitle={tKey('New test')}
      defaultSort={{ key: 'evaluationDate', order: 'desc' }}
      columns={[
        { key: 'evaluationDate', title: t('Date'), format: 'datetime' },
        { key: 'lesson.title', title: t('Lesson'), sortable: false },
        { key: 'evaluationType', title: t('Test type'), format: 'translate', sortable: false },
        {
          key: 'status', title: t('Status'), sortable: false,
          format: value => (
            <span className={`mv-status ${value === 'COMPLETED' ? 'mv-status--success' : 'mv-status--neutral'}`}>
              {value === 'COMPLETED' ? t('Published') : t('Draft')}
            </span>
          ),
        },
      ]}
      rowActions={[
        { title: tKey('View'), variant: 'outlined', show: row => row.status === 'COMPLETED', link: row => editor(row, true) },
        { title: tKey('Continue'), variant: 'outlined', show: row => row.status !== 'COMPLETED', link: row => editor(row, false) },
      ]}
      emptyText={t('No tests yet')}
    />
  )
}

/**
 * One test of a class: lesson, type, date, the paper as a PDF and a grade (0–20) per student. A draft is saved
 * for later or published to the parents; a published test is read-only.
 */
export function GradeEdit({ id, search }: { id?: string; search: GradeSearch }) {
  const { t } = useTranslation()
  const departments = useDepartmentOptions()
  const types = useLookup<{ id: string; title: string }>('assessments/evaluation-type/list')
  const editor = useRecordForm({
    endpoint: 'assessments',
    id,
    load: () => loadTest(id, search.department),
    loadKey: [search.department],
    loadEnabled: !!id || !!search.department,
    toRequest: values => testPayload(values),
  })
  const record = editor.record
  const lessons = useLessonOptions(record.department ?? search.department)
  const published = record.status === 'COMPLETED'
  const mode = published ? 'view' : modeOf(id, search)

  const fields: FieldConfig[] = [
    { id: 'department', type: 'select', label: t('Class'), options: departments, disabled: true, colSize: 6 },
    { id: 'lesson', type: 'select', object: true, label: t('Lesson'), options: lessons, required: true, autoSelect: true, colSize: 6 },
    { id: 'evaluationType', type: 'select', label: t('Test type'), required: true, colSize: 6,
      options: (types.data ?? []).map(type => ({ id: type.id, title: t(type.id) })) },
    { id: 'evaluationDate', type: 'datetime-local', label: t('Date'), required: true, max: isoDateTimeLocal(), colSize: 6 },
    { id: 'comments', type: 'text', label: t('Description (optional)'), maxLength: 255 },
    { id: 'document', type: 'file', label: t('Test PDF (optional)'), maxBytes: MAX_PDF_BYTES, testId: 'test-pdf-input' },
  ]
  const grid: FieldConfig = {
    id: 'rows', type: 'grid', label: t('Grades'), rowKey: 'studentId', rowLabel: 'name',
    hint: mode === 'view' ? undefined : t('Empty grades are not saved'),
    emptyText: editor.loading ? t('Loading…') : t('No students in this class'),
    validate: rows => ((rows as GradeRow[]).some(row => row.grade.trim()) ? '' : t('Enter at least one grade')),
    columns: [
      { id: 'name', type: 'text', label: t('Student'), readonly: true, width: 'minmax(160px, 1.2fr)' },
      { id: 'grade', type: 'text', label: t('Grade (0–20)'), placeholder: t('Not graded'), inputMode: 'decimal', width: '160px',
        pattern: GRADE_PATTERN, patternMessage: tKey('Grades go from 0 to 20') },
      { id: 'comments', type: 'text', label: t('Comment'), maxLength: 255, width: 'minmax(160px, 2fr)' },
    ],
  }
  const sections: GroupConfig[] = [{ fields }, { fields: [grid] }]

  return (
    <RecordForm
      heading={mode === 'new' ? t('New test') : mode === 'edit' ? t('Edit draft') : t('Published test')}
      caption={t('Grades')}
      listLink={{ to: '/staff/grades', search: { department: record.department ?? search.department } }}
      mode={mode}
      editor={editor}
      groups={sections}
      submitActions={[
        { title: tKey('Save as draft'), variant: 'outlined', transform: body => ({ ...body, complete: false }), successMessage: tKey('Draft saved') },
        { title: tKey('Publish to parents'), variant: 'contained', transform: body => ({ ...body, complete: true }), successMessage: tKey('Grades published') },
      ]}
    />
  )
}

