import { useState } from 'react'
import { useNavigate, useSearch } from '@tanstack/react-router'
import { useTranslation } from 'react-i18next'
import Tab from '@mui/material/Tab'
import Tabs from '@mui/material/Tabs'
import { formatDate, isoDate } from '@/lib/format'
import { useSession } from '@/lib/session'
import type { UploadedFile } from '@/lib/files'
import ResourceList from '@/components/records/ResourceList'
import RecordForm from '@/components/records/RecordForm'
import { useRecordForm } from '@/components/records/useRecordForm'
import type { RecordSearch } from '@/components/records/searchParams'
import { materialsSearchSchema } from './search'
import type { RecordData, FieldConfig, Option } from '@/components/records/types'
import { useDepartmentOptions, useLessonOptions } from '@/features/academics/schoolOptions'
import { useGroups } from '@/features/organization/queries'
import { groupOptions } from '@/features/organization/groupOptions'
import { dayLessonOptions, useDayLessons } from '@/features/attendance/dayLessons'
import type { Area } from '@/features/announcements/Announcements'
import { itemOptions, useMaterialList, type MaterialItemRef } from './lists'
import { tKey } from '@/lib/i18n'
import { hourTimes } from '@/features/program/hours'
import type { components } from '@/api/v1'

type TaughtLessonView = components['schemas']['TaughtLessonView']

const listPath = (area: Area) => `/${area}/taught-materials-list` as const
const editPath = (area: Area) => `/${area}/taught-materials-edit/{-$id}` as const
const MAX_MATERIAL_PDF_BYTES = 30 * 1024 * 1024

const itemsText = (items: MaterialItemRef[] = []) => items.map(item => item.path).join(', ')

/**
 * What was taught in each dated lesson (CUR-TM-001): staff list a group's lessons and the coverage of its material
 * list; parents list their child's lessons from the day they took place.
 */
export function MaterialsList({ area }: { area: Area }) {
  const { t } = useTranslation()
  const [tab, setTab] = useState<'lessons' | 'coverage'>('lessons')
  const staff = area === 'admin'
  return (
    <section className="mv-page">
      {staff && (
        <Tabs value={tab} onChange={(_, value) => setTab(value)} className="mv-mb-6">
          <Tab value="lessons" label={t('Lessons taught')} />
          <Tab value="coverage" label={t('Coverage')} />
        </Tabs>
      )}
      {tab === 'lessons' ? <TaughtLessons area={area} /> : <Coverage />}
    </section>
  )
}

function TaughtLessons({ area }: { area: Area }) {
  const { t } = useTranslation()
  const { student } = useSession()
  const { groupId } = materialsSearchSchema.parse(useSearch({ strict: false }))
  const staff = area === 'admin'
  const groups = groupOptions(useGroups({}, staff).data)
  const lessons = useLessonOptions(staff ? groupId : undefined)
  const filters: FieldConfig[] = staff
    ? [
        { id: 'groupId', type: 'select', label: t('Class'), options: groups, required: true, autoSelect: true, colSize: 3 },
        { id: 'lessonId', type: 'select', label: t('Lesson'), options: lessons, colSize: 3, resetWith: 'groupId' },
        { id: 'from', type: 'date', label: t('Taught Date From'), colSize: 3 },
        { id: 'to', type: 'date', label: t('Taught Date To'), colSize: 3 },
      ]
    : [
        { id: 'from', type: 'date', label: t('Taught Date From'), colSize: 4 },
        { id: 'to', type: 'date', label: t('Taught Date To'), colSize: 4 },
      ]
  return (
    <ResourceList
      endpoint="taught-materials"
      path="v1/materials/taught"
      paged={false}
      title={t('Taught Materials')}
      backLink={{ to: `/${area}` as const }}
      rowKey={row => row.sessionId}
      columns={[
        { key: 'date', title: t('Taught Date'), format: 'date' },
        { key: 'startTime', title: t('Time'), format: (_value, row) => hourTimes(row as unknown as TaughtLessonView) },
        { key: 'lesson.title', title: t('Lesson') },
        { key: 'group.title', title: t('Department') },
        { key: 'items', title: t('Material items'), sortable: false, format: value => itemsText(value as MaterialItemRef[]) },
        { key: 'notes', title: t('Notes'), format: 'html', sortable: false },
      ]}
      defaultSort={{ key: 'date', order: 'desc' }}
      query={staff ? {} : { studentId: student?.id }}
      filters={filters}
      prompt={t('Select a class')}
      createLink={staff ? { to: editPath(area), search: { mode: 'new' } } : undefined}
      viewLink={row => ({ to: editPath(area), params: { id: String(row.sessionId) }, search: { mode: 'view' } })}
      editLink={staff ? row => ({ to: editPath(area), params: { id: String(row.sessionId) } }) : undefined}
      viewTitle={tKey('Taught Material')}
      emptyText={t('No taught material yet')}
    />
  )
}

/** A group's material list for one of its lessons, with how often and when each item was taught (CUR-SYL-001). */
function Coverage() {
  const { t } = useTranslation()
  const { groupId } = materialsSearchSchema.parse(useSearch({ strict: false }))
  const groups = useDepartmentOptions()
  const lessons = useLessonOptions(groupId)
  return (
    <ResourceList
      endpoint="material-coverage"
      path="v1/materials/coverage"
      paged={false}
      title={t('Coverage')}
      description={t('Coverage help')}
      rowKey={row => row.itemId}
      filters={[
        { id: 'groupId', type: 'select', label: t('Class'), options: groups, required: true, autoSelect: true, colSize: 4 },
        { id: 'lessonId', type: 'select', label: t('Lesson'), options: lessons, required: true, autoSelect: true, colSize: 4,
          resetWith: 'groupId' },
      ]}
      prompt={t('Select class and lesson')}
      columns={[
        { key: 'path', title: t('Material item'), sortable: false },
        { key: 'timesTaught', title: t('Times taught'), align: 'center', sortable: false,
          format: value => <span className={`mv-status ${value ? 'mv-status--present' : 'mv-status--neutral'}`}>{String(value ?? 0)}</span> },
        { key: 'lastTaught', title: t('Last taught'), format: 'date', sortable: false },
      ]}
      defaultSort={{ key: 'path', order: 'asc' }}
      emptyText={t('The material list is empty')}
    />
  )
}

/**
 * One dated lesson's taught material: staff choose the group, day and lesson (or open one from the list), pick items
 * of the lesson's material list and add notes and files; parents read it.
 */
export function MaterialEdit({ area, id, search }: { area: Area; id?: string; search: RecordSearch }) {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const staff = area === 'admin'
  const mode = !staff || search.mode === 'view' ? 'view' : 'edit'
  const [key, setKey] = useState<RecordData>({ department: null, date: isoDate(), session: id ? Number(id) : null })
  const sessionId = id ? Number(id) : key.session
  const groups = groupOptions(useGroups({}, staff && !id).data)
  const dayLessons = useDayLessons(!id ? key.department : undefined, key.date)
  const editor = useRecordForm({
    endpoint: 'taught-materials',
    loadPath: `v1/materials/lessons/${sessionId}`,
    loadEnabled: !!sessionId,
    initial: { ...key, itemIds: [], notes: '', files: [] },
    toForm: record => ({
      ...record,
      itemIds: (record.items ?? []).map((item: MaterialItemRef) => item.id),
      notes: record.notes ?? '',
      files: record.files ?? [],
    }),
    toRequest: record => ({
      itemIds: record.itemIds ?? [],
      notes: record.notes || null,
      fileIds: (record.files ?? []).map((file: UploadedFile) => file.id),
    }),
    savePath: `v1/materials/lessons/${sessionId}`,
    saveMethod: 'put',
    applyResponse: true,
  })
  const record = editor.record
  const list = useMaterialList(staff ? record.lesson?.id : undefined, staff ? record.gradeLevel?.id : undefined)
  const kept = (record.items ?? []).map((item: MaterialItemRef) => item.id)
  const options: Option[] = staff
    ? itemOptions(list.data?.items, kept)
    : (record.items ?? []).map((item: MaterialItemRef) => ({ id: item.id, title: item.path }))

  const keyFields: FieldConfig[] = [
    { id: 'department', type: 'select', label: t('Class'), options: groups, required: true, autoSelect: true, colSize: 4 },
    { id: 'date', type: 'date', label: t('Date'), required: true, colSize: 4 },
    { id: 'session', type: 'select', label: t('Lesson'), options: dayLessonOptions(dayLessons.data, t), required: true,
      autoSelect: true, disabled: !key.department,
      emptyText: dayLessons.isLoading ? t('Loading…') : t('No lessons that day'), colSize: 4 },
  ]
  const lessonText = record.sessionId
    ? `${record.lesson?.title} · ${record.group?.title} · ${formatDate(record.date)} ${hourTimes(record as unknown as TaughtLessonView)}`
    : undefined
  const fields: FieldConfig[] = [
    { id: 'itemIds', type: 'select', multiple: true, label: t('Material items'), options,
      emptyText: staff ? t('The material list is empty') : undefined,
      hint: staff ? t('Material items help') : undefined },
    { id: 'notes', type: 'richtext', label: t('Notes') },
    { id: 'recordedBy', type: 'select', object: true, label: t('Teacher'), hidden: mode !== 'view' || !record.recordedBy,
      disabled: true, options: record.recordedBy ? [record.recordedBy] : [] },
  ]
  const files: FieldConfig = { id: 'files', type: 'file', multiple: true, maxBytes: MAX_MATERIAL_PDF_BYTES, testId: 'material-pdf-input' }

  return (
    <RecordForm
      caption={t('Taught Materials')}
      title={t('Taught Material(gen)')}
      heading={lessonText}
      listLink={{ to: listPath(area) }}
      mode={mode}
      editor={editor}
      stay={!id}
      groups={[
        { fields: keyFields, hidden: !!id, description: sessionId ? undefined : t('Select class, date and lesson') },
        { title: t('Basic Information'), fields, hidden: !sessionId },
        { title: t('Attachments'), fields: [files], hidden: !sessionId || (mode === 'view' && !record.files?.length) },
      ]}
      onFieldChange={(field, _value, next) =>
        field === 'department' || field === 'date' ? { ...next, session: null } : next}
      onEdit={(field, value) => {
        if (!['department', 'date', 'session'].includes(field)) return
        const changed = { ...key, [field]: value, ...(field === 'session' ? {} : { session: null }) }
        setKey(changed)
        if (field === 'session' && value) {
          void navigate({ to: editPath(area), params: { id: String(value) }, replace: true })
        }
      }}
    />
  )
}
