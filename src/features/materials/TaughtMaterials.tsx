import { useSearch } from '@tanstack/react-router'
import { useTranslation } from 'react-i18next'
import dayjs from 'dayjs'
import { isoDate } from '@/lib/format'
import { useLookup } from '@/lib/lookups'
import { useSession } from '@/lib/session'
import type { UploadedFile } from '@/lib/files'
import ResourceList from '@/components/records/ResourceList'
import RecordForm from '@/components/records/RecordForm'
import { useRecordForm, modeOf } from '@/components/records/useRecordForm'
import type { RecordSearch } from '@/components/records/searchParams'
import { materialsSearchSchema } from './search'
import type { RecordData, FieldConfig, Option } from '@/components/records/types'
import { useSchoolOptions } from '@/features/academics/schoolOptions'
import type { Area } from '@/features/announcements/Announcements'
import { tKey } from '@/lib/i18n'

const listPath = (area: Area) => `/${area}/taught-materials-list` as const
const editPath = (area: Area) => `/${area}/taught-materials-edit/{-$id}` as const
const MAX_MATERIAL_PDF_BYTES = 30 * 1024 * 1024

/** What was taught in each lesson, with books and files (staff record it; parents of the class read it). */
export function MaterialsList({ area }: { area: Area }) {
  const { t } = useTranslation()
  const { profile, student } = useSession()
  const school = useSchoolOptions(area === 'admin')
  const studentLessons = useLookup('structures/lessons/list', { student: student?.id }, area === 'guardian' && !!student?.id)
  // The department filter lists the chosen class's departments.
  const selectedClass = materialsSearchSchema.parse(useSearch({ strict: false })).schoolClass

  const filters: FieldConfig[] = area === 'admin'
    ? [
        { id: 'schoolClass', type: 'select', label: t('Grade level'), options: school.classOptions, colSize: 6 },
        { id: 'department', type: 'select', label: t('Department'), colSize: 6, visibleWhen: 'schoolClass',
          options: selectedClass ? school.departmentsOfClasses([selectedClass]) : [] },
        { id: 'taughtfrom', type: 'date', label: t('Taught Date From'), colSize: 4 },
        { id: 'taughto', type: 'date', label: t('Taught Date To'), colSize: 4 },
        { id: 'availableUntil', type: 'date', label: t('Available Until'), colSize: 4 },
      ]
    : [
        { id: 'lesson', type: 'select', label: t('Lesson'), colSize: 4, options: (studentLessons.data ?? []) as Option[] },
        { id: 'taughtfrom', type: 'date', label: t('Taught Date From'), colSize: 4 },
        { id: 'taughto', type: 'date', label: t('Taught Date To'), colSize: 4 },
      ]

  return (
    <ResourceList
      className="mv-page"
      endpoint="taught-materials"
      title={t('Taught Materials')}
      backLink={{ to: `/${area}` as const }}
      columns={[
        { key: 'taughtDate', title: t('Taught Date'), format: 'date' },
        { key: 'lesson.title', title: t('Lesson') },
        { key: 'department.schoolClass.title', title: t('Grade level'), sortable: false },
        { key: 'department.title', title: t('Department') },
        { key: 'comments', title: t('Taught Material'), format: 'html', sortable: false },
      ]}
      defaultSort={{ key: 'taughtDate', order: 'desc' }}
      query={area === 'admin' ? { school: profile?.school?.id } : { student: student?.id }}
      filters={filters}
      createLink={area === 'admin' ? { to: editPath(area), search: { mode: 'new' } } : undefined}
      viewLink={row => ({ to: editPath(area), params: { id: String(row.id) }, search: { mode: 'view' } })}
      editLink={area === 'admin' ? row => ({ to: editPath(area), params: { id: String(row.id) } }) : undefined}
      viewTitle={tKey('Taught Material')}
    />
  )
}

export function MaterialEdit({ area, id, search }: { area: Area; id?: string; search: RecordSearch }) {
  const { t } = useTranslation()
  const mode = area === 'guardian' ? 'view' : modeOf(id, search)
  const staff = area === 'admin'
  const school = useSchoolOptions(staff)
  const editor = useRecordForm({
    endpoint: 'taught-materials',
    id,
    copy: search.mode === 'copy',
    initial: { files: [], students: [] },
    toForm: record => ({
      ...record,
      schoolClass: record.department?.schoolClass ?? null,
      files: record.files ?? [],
      students: (record.students ?? []).map((s: RecordData) => ({ id: s.id, title: s.title ?? `${s.lastName} ${s.firstName}` })),
    }),
    toRequest: ({ schoolClass: _schoolClass, ...record }) => ({
      ...record,
      files: (record.files ?? []).map((file: UploadedFile) => ({ id: file.id, title: file.title })),
    }),
  })
  const record = editor.record
  const departmentId = record.department?.id
  const lessons = useLookup(`structures/departments/${departmentId}/lessons`, undefined, staff && !!departmentId)
  const students = useLookup<{ id: number; firstName: string; lastName: string }>('structures/students/list', { department: departmentId }, staff && !!departmentId)

  // Taught in the last week, up to today (the API refuses older or future dates).
  const today = isoDate()
  const weekAgo = isoDate(dayjs().subtract(7, 'day').toDate())
  const fields: FieldConfig[] = [
    { id: 'schoolClass', type: 'select', object: true, label: t('Grade level'), options: school.classOptions, required: true, hidden: !staff, colSize: 6 },
    { id: 'department', type: 'select', object: true, label: t('Department'), required: true, hidden: !staff, colSize: 6,
      options: record.schoolClass ? school.departmentsOfClasses([record.schoolClass.id]) : [] },
    { id: 'lesson', type: 'select', object: true, label: t('Lesson'), required: true, colSize: 6,
      options: staff ? (lessons.data ?? []) as Option[] : record.lesson ? [record.lesson] : [] },
    { id: 'taughtDate', type: 'date', label: t('Taught Date'), required: true, min: weekAgo, max: today, colSize: 6 },
    { id: 'creator', type: 'select', object: true, label: t('Teacher'), hidden: mode !== 'view', disabled: true,
      options: record.creator ? [record.creator] : [] },
    { id: 'students', type: 'select', object: true, multiple: true, label: t('Students'), required: true, hidden: !staff,
      options: (students.data ?? []).map(s => ({ id: s.id, title: `${s.lastName} ${s.firstName}` })) },
    { id: 'availableUntil', type: 'date', label: t('Available Until'), hidden: !staff },
    { id: 'book', type: 'text', label: t('Books'), required: true },
    { id: 'comments', type: 'richtext', label: t('Taught Material'), required: true },
  ]
  const files: FieldConfig = { id: 'files', type: 'file', multiple: true, maxBytes: MAX_MATERIAL_PDF_BYTES, testId: 'material-pdf-input' }

  return (
    <>
      <RecordForm
        caption={t('Taught Materials')}
        title={t('Taught Material(gen)')}
        listLink={{ to: listPath(area) }}
        mode={mode}
        editor={editor}
        groups={[{ title: t('Basic Information'), fields }, { title: t('Attachments'), fields: [files], hidden: mode === 'view' && !record.files?.length }]}
        onFieldChange={(field, _value, next) => {
          if (field === 'schoolClass') return { ...next, department: null, lesson: null, students: [] }
          if (field === 'department') return { ...next, lesson: null, students: [] }
          return next
        }}
      />
      {staff && record.id && mode !== 'new' && (
        <ResourceList
          endpoint="taught-materials"
          path={`taught-materials/${record.id}/recipients`}
          title={t('Parents informed')}
          defaultSort={{ key: 'guardianName', order: 'asc' }}
          columns={[
            { key: 'guardianName', title: t('Parent') },
            { key: 'studentName', title: t('Student') },
          ]}
        />
      )}
    </>
  )
}
