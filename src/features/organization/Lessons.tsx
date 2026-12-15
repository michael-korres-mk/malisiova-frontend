import { useTranslation } from 'react-i18next'
import api from '@/lib/api'
import { useSession } from '@/lib/session'
import { tKey } from '@/lib/i18n'
import { useLookup } from '@/lib/lookups'
import ResourceList from '@/components/records/ResourceList'
import RecordForm from '@/components/records/RecordForm'
import { modeOf } from '@/components/records/useRecordForm'
import type { RecordSearch } from '@/components/records/searchParams'
import type { FieldConfig, Option, RecordData } from '@/components/records/types'
import { idOf, loadFromList, useV1Form } from './forms'
import type { GradeLevelView, LessonView } from './types'

const LESSONS = 'v1/lessons'
const GRADE_LEVELS = 'v1/grade-levels'
const byTitle = (data: RecordData) => [...(data as unknown as RecordData[])].sort((a, b) => String(a.title).localeCompare(String(b.title)))

/** The lessons (subjects) the centre teaches. */
export function LessonsList() {
  const { t } = useTranslation()
  const { hasAuthority } = useSession()
  const canEdit = hasAuthority('structure_edit')
  return (
    <ResourceList
      className="mv-page"
      endpoint={LESSONS}
      paged={false}
      select={byTitle}
      title={t('Lessons')}
      backLink={{ to: '/admin/organization' }}
      columns={[
        { key: 'title', title: t('Title') },
        { key: 'description', title: t('Description') },
        { key: 'enabled', title: t('Active'), format: 'boolean' },
      ]}
      createLink={canEdit ? { to: '/admin/lessons-edit/{-$id}', search: { mode: 'new' } } : undefined}
      createTitle={tKey('New lesson')}
      editLink={canEdit ? row => ({ to: '/admin/lessons-edit/{-$id}', params: { id: String(row.id) } }) : undefined}
    />
  )
}

export function LessonEdit({ id, search }: { id?: string; search: RecordSearch }) {
  const { t } = useTranslation()
  const editor = useV1Form({
    endpoint: LESSONS,
    id,
    load: id ? loadFromList(LESSONS, id) : undefined,
    loadKey: [id],
    initial: { title: '', description: '', enabled: true },
    toRequest: ({ title, description, enabled }) => ({ title: title?.trim(), description: description || null, enabled: !!enabled }),
  })
  const fields: FieldConfig[] = [
    { id: 'title', type: 'text', label: t('Title'), required: true, maxLength: 100 },
    { id: 'description', type: 'textarea', label: t('Description'), rows: 2 },
    { id: 'enabled', type: 'checkbox', optionLabel: t('Active') },
  ]
  return (
    <RecordForm
      caption={t('Lessons')}
      title={t('Lesson(gen)')}
      listLink={{ to: '/admin/lessons-list' }}
      mode={modeOf(id, search)}
      editor={editor}
      groups={[{ fields }]}
    />
  )
}

/** Grade levels in their order, with the lessons taught at each. */
export function GradeLevelsList() {
  const { t } = useTranslation()
  const { hasAuthority } = useSession()
  const canEdit = hasAuthority('structure_edit')
  return (
    <ResourceList
      className="mv-page"
      endpoint={GRADE_LEVELS}
      paged={false}
      select={data => [...(data as unknown as GradeLevelView[])].sort((a, b) => (a.ordering ?? 0) - (b.ordering ?? 0)) as unknown as RecordData[]}
      title={t('Grade levels')}
      backLink={{ to: '/admin/organization' }}
      columns={[
        { key: 'ordering', title: t('Order'), align: 'center' },
        { key: 'title', title: t('Title') },
        { key: 'lessons', title: t('Lessons'), format: value => (value as Option[] | undefined)?.map(lesson => lesson.title).join(', ') },
        { key: 'enabled', title: t('Active'), format: 'boolean' },
      ]}
      createLink={canEdit ? { to: '/admin/grade-levels-edit/{-$id}', search: { mode: 'new' } } : undefined}
      createTitle={tKey('New grade level')}
      editLink={canEdit ? row => ({ to: '/admin/grade-levels-edit/{-$id}', params: { id: String(row.id) } }) : undefined}
    />
  )
}

export function GradeLevelEdit({ id, search }: { id?: string; search: RecordSearch }) {
  const { t } = useTranslation()
  const lessons = useLookup<LessonView>(LESSONS)
  const editor = useV1Form({
    endpoint: GRADE_LEVELS,
    id,
    load: id ? loadFromList(GRADE_LEVELS, id) : undefined,
    loadKey: [id],
    initial: { title: '', description: '', ordering: null, enabled: true, lessons: [] },
    toForm: level => ({ ...level, lessons: (level.lessons ?? []).map(({ id: lessonId, title }: Option) => ({ id: lessonId, title })) }),
    toRequest: ({ title, description, ordering, enabled }) => ({
      title: title?.trim(), description: description || null, ordering: ordering === '' || ordering == null ? null : Number(ordering), enabled: !!enabled,
    }),
    // The lessons are a set of their own: replaced after the grade level is saved.
    afterSave: (saved, values) => api.put(`${GRADE_LEVELS}/${saved.id}/lessons`, {
      lessonIds: (values.lessons ?? []).map(idOf).filter((lessonId: number | null) => lessonId != null),
    }),
  })
  const fields: FieldConfig[] = [
    { id: 'title', type: 'text', label: t('Title'), required: true, maxLength: 100, colSize: 8 },
    { id: 'ordering', type: 'number', label: t('Order'), min: 0, colSize: 4 },
    { id: 'description', type: 'textarea', label: t('Description'), rows: 2 },
    { id: 'lessons', type: 'select', object: true, multiple: true, label: t('Lessons'),
      options: (lessons.data ?? []).filter(lesson => lesson.enabled).map(({ id: lessonId, title }) => ({ id: lessonId, title })) },
    { id: 'enabled', type: 'checkbox', optionLabel: t('Active') },
  ]
  return (
    <RecordForm
      caption={t('Grade levels')}
      title={t('Grade level(gen)')}
      listLink={{ to: '/admin/grade-levels-list' }}
      mode={modeOf(id, search)}
      editor={editor}
      groups={[{ fields }]}
    />
  )
}
