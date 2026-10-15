import { useTranslation } from 'react-i18next'
import { isoDateTimeLocal } from '@/lib/format'
import { useLookup } from '@/lib/lookups'
import { MAX_PDF_BYTES } from '@/lib/files'
import EntityList from '@/components/entity/EntityList'
import EntityPage from '@/components/entity/EntityPage'
import { useRememberedState } from '@/components/entity/listMemory'
import { useEntityEditor, modeOf, type EntitySearch } from '@/components/entity/useEntityEditor'
import type { Entity, FieldConfig, SectionConfig } from '@/components/entity/types'
import { useDepartmentOptions, useLessonOptions } from '@/features/academics/schoolOptions'
import { GRADE_PATTERN, loadTest, testPayload, type GradeRow } from './grades'

/** The tests of a class, newest first: drafts continue in the editor, published ones open read-only. */
export function GradesList() {
  const { t } = useTranslation()
  const [filters, setFilters] = useRememberedState<Entity>('staff-grades', {})
  const departments = useDepartmentOptions()
  const department: number | undefined = filters.department ?? undefined
  const editor = (row: Entity, view: boolean) => ({
    to: '/staff/grades-edit/{-$id}' as const,
    params: { id: String(row.id) },
    search: { view: view || undefined, department },
  })

  return (
    <EntityList
      className="mv-page"
      endpoint="assessments"
      title={t('Grades')}
      description={t('Grades help')}
      filters={[{
        id: 'department', type: 'select', label: t('Class'), options: departments, required: true, autoSelect: true,
        noDataText: t('No classes available'), colSize: 6,
      }]}
      filterValues={filters}
      onFiltersChange={setFilters}
      prompt={t('Select a class')}
      createLink={department ? { to: '/staff/grades-edit/{-$id}', search: { insert: true, department } } : undefined}
      createTitle="New test"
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
        { title: 'View', variant: 'outlined', show: row => row.status === 'COMPLETED', link: row => editor(row, true) },
        { title: 'Continue', variant: 'outlined', show: row => row.status !== 'COMPLETED', link: row => editor(row, false) },
      ]}
      emptyText={t('No tests yet')}
    />
  )
}

export interface GradeSearch extends EntitySearch {
  department?: number
}

/**
 * One test of a class: lesson, type, date, the paper as a PDF and a grade (0–20) per student. A draft is saved
 * for later or published to the parents; a published test is read-only.
 */
export function GradeEdit({ id, search }: { id?: string; search: GradeSearch }) {
  const { t } = useTranslation()
  const departments = useDepartmentOptions()
  const types = useLookup<{ id: string; title: string }>('assessments/evaluation-type/list')
  const editor = useEntityEditor({
    endpoint: 'assessments',
    id,
    load: () => loadTest(id, search.department),
    loadKey: [search.department],
    loadEnabled: !!id || !!search.department,
    dataTransformation: entity => testPayload(entity),
  })
  const entity = editor.entity
  const lessons = useLessonOptions(entity.department ?? search.department)
  const published = entity.status === 'COMPLETED'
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
    noDataText: editor.loading ? t('Loading…') : t('No students in this class'),
    validate: rows => ((rows as GradeRow[]).some(row => row.grade.trim()) ? '' : t('Enter at least one grade')),
    columns: [
      { id: 'name', type: 'text', label: t('Student'), readonly: true, width: 'minmax(160px, 1.2fr)' },
      { id: 'grade', type: 'text', label: t('Grade (0–20)'), placeholder: t('Not graded'), inputMode: 'decimal', width: '160px',
        pattern: GRADE_PATTERN, patternMessage: 'Grades go from 0 to 20' },
      { id: 'comments', type: 'text', label: t('Comment'), maxLength: 255, width: 'minmax(160px, 2fr)' },
    ],
  }
  const sections: SectionConfig[] = [{ fields }, { fields: [grid] }]

  return (
    <EntityPage
      heading={mode === 'insert' ? t('New test') : mode === 'edit' ? t('Edit draft') : t('Published test')}
      caption={t('Grades')}
      listLink={{ to: '/staff/grades' }}
      mode={mode}
      editor={editor}
      sections={sections}
      submitActions={[
        { title: 'Save as draft', variant: 'outlined', transform: body => ({ ...body, complete: false }), successMessage: 'Draft saved' },
        { title: 'Publish to parents', variant: 'contained', transform: body => ({ ...body, complete: true }), successMessage: 'Grades published' },
      ]}
    />
  )
}

