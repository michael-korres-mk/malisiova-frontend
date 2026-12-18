import { useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import Button from '@mui/material/Button'
import Grid from '@mui/material/Grid'
import AddIcon from '@mui/icons-material/Add'
import LogoutOutlinedIcon from '@mui/icons-material/LogoutOutlined'
import api, { apiErrorMessage, type Page } from '@/lib/api'
import { isoDate } from '@/lib/format'
import { tKey } from '@/lib/i18n'
import { useLookup } from '@/lib/lookups'
import { useSession } from '@/lib/session'
import ErrorSummary from '@/components/common/ErrorSummary'
import FieldInput from '@/components/records/FieldInput'
import ResourceList from '@/components/records/ResourceList'
import RecordForm from '@/components/records/RecordForm'
import { modeOf } from '@/components/records/useRecordForm'
import type { FieldConfig, Option, RecordData } from '@/components/records/types'
import { useSchoolYearFilter } from '@/features/academics/schoolOptions'
import { ALL, idOf, usePeopleOptions, useV1Form } from './forms'
import { schoolYearOptions } from './groupOptions'
import { useSchoolYears } from './queries'
import type { GroupSearch } from './search'
import { GROUP_KINDS, type GradeLevelView, type GroupDetailView, type StudentView } from './types'

const ENDPOINT = 'v1/groups'

/** Kinds of group as select options. */
function useKindOptions(): Option[] {
  const { t } = useTranslation()
  return GROUP_KINDS.map(kind => ({ id: kind, title: t(kind) }))
}

/** Grade levels as select options, in their order. */
function useGradeLevelOptions(): Option[] {
  const levels = useLookup<GradeLevelView>('v1/grade-levels')
  return [...(levels.data ?? [])]
    .sort((a, b) => (a.ordering ?? 0) - (b.ordering ?? 0))
    .map(({ id, title }) => ({ id, title }))
}

/** Groups of a school year (default: the current one): classes, small groups and one-to-one lessons. */
export function GroupsList() {
  const { t } = useTranslation()
  const { hasAuthority } = useSession()
  const canEdit = hasAuthority('structure_edit')
  const yearFilter = useSchoolYearFilter()
  const kinds = useKindOptions()
  const gradeLevels = useGradeLevelOptions()

  return (
    <ResourceList
      className="mv-page"
      endpoint={ENDPOINT}
      paged={false}
      select={data => [...(data as unknown as RecordData[])].sort((a, b) => String(a.title).localeCompare(String(b.title)))}
      title={t('Groups')}
      description={t('Groups help')}
      backLink={{ to: '/admin/organization' }}
      filters={[
        yearFilter,
        { id: 'kind', type: 'select', label: t('Kind'), options: kinds, colSize: 4 },
        { id: 'gradeLevel', type: 'select', label: t('Grade level'), options: gradeLevels, colSize: 4 },
      ]}
      columns={[
        { key: 'title', title: t('Title') },
        { key: 'kind', title: t('Kind'), format: 'translate' },
        { key: 'gradeLevel.title', title: t('Grade level') },
        { key: 'schoolYear.title', title: t('School Year') },
        { key: 'responsibleTeacher.title', title: t('Responsible teacher') },
        { key: 'students', title: t('Students'), align: 'center',
          format: (value, row) => (row.capacity ? `${value}/${row.capacity}` : String(value ?? 0)) },
        { key: 'enabled', title: t('Active'), format: 'boolean' },
      ]}
      createLink={canEdit ? { to: '/admin/groups-edit/{-$id}', search: { mode: 'new' } } : undefined}
      createTitle={tKey('New group')}
      viewLink={row => ({ to: '/admin/groups-edit/{-$id}', params: { id: String(row.id) }, search: { mode: canEdit ? undefined : 'view' } })}
      viewTitle={canEdit ? tKey('Edit') : tKey('View')}
      allowDelete={canEdit}
      emptyText={t('No groups in this school year')}
    />
  )
}

const ref = (value: { id: number; title: string } | null | undefined) => (value ? { id: value.id, title: value.title } : null)

/** A group's details; an existing group also shows its teachers and who attends it. */
export function GroupEdit({ id, search }: { id?: string; search: GroupSearch }) {
  const { t } = useTranslation()
  const { profile, hasAuthority } = useSession()
  const mode = hasAuthority('structure_edit') ? modeOf(id, search) : 'view'
  const kinds = useKindOptions()
  const gradeLevels = useGradeLevelOptions()
  const years = useSchoolYears()
  const teachers = usePeopleOptions('v1/teachers', mode !== 'view')
  const editor = useV1Form({
    endpoint: ENDPOINT,
    id,
    initial: { title: '', description: '', kind: 'CLASS', capacity: null, enabled: true, schoolYear: null, gradeLevel: null, responsibleTeacher: null, shortCode: '' },
    toForm: data => {
      const { group, teachers: assignments } = data as unknown as GroupDetailView
      return {
        ...group, assignments, shortCode: group.shortCode ?? '',
        schoolYear: ref(group.schoolYear), gradeLevel: ref(group.gradeLevel), responsibleTeacher: ref(group.responsibleTeacher),
      }
    },
    toRequest: record => ({
      title: record.title?.trim(),
      description: record.description || null,
      kind: record.kind,
      capacity: record.capacity === '' || record.capacity == null ? null : Number(record.capacity),
      enabled: !!record.enabled,
      schoolId: record.school?.id ?? profile?.school?.id ?? null,
      schoolYearId: idOf(record.schoolYear),
      gradeLevelId: idOf(record.gradeLevel),
      responsibleTeacherId: idOf(record.responsibleTeacher),
      shortCode: record.shortCode?.trim() || null,
    }),
  })
  const record = editor.record
  const exists = !!id && search.mode !== 'copy'

  const fields: FieldConfig[] = [
    { id: 'title', type: 'text', label: t('Title'), required: true, maxLength: 100, colSize: 6 },
    { id: 'kind', type: 'select', label: t('Kind'), options: kinds, required: true, colSize: 3 },
    { id: 'capacity', type: 'number', label: t('Capacity'), min: 1, hint: t('Empty: no limit'), colSize: 3 },
    { id: 'shortCode', type: 'text', label: t('Short code'), maxLength: 12, hint: t('Short code hint'), colSize: 3 },
    // A group belongs to its school year and grade level for good.
    { id: 'schoolYear', type: 'select', object: true, label: t('School Year'), options: schoolYearOptions(years.data),
      disabled: exists, hint: exists ? undefined : t('Empty: the current year'), colSize: 6 },
    { id: 'gradeLevel', type: 'select', object: true, label: t('Grade level'), options: gradeLevels, disabled: exists, colSize: 6 },
    { id: 'responsibleTeacher', type: 'select', object: true, label: t('Responsible teacher'), options: teachers, colSize: 6 },
    { id: 'description', type: 'textarea', label: t('Description'), rows: 2 },
    { id: 'enabled', type: 'checkbox', optionLabel: t('Active') },
  ]

  return (
    <>
      <RecordForm
        caption={t('Groups')}
        title={t('Group(gen)')}
        listLink={{ to: '/admin/groups-list' }}
        mode={mode}
        editor={editor}
        groups={[{ title: t('Basic Information'), fields }]}
      />
      {exists && record.id && (
        <>
          <GroupTeachers groupId={record.id} lessons={(record.lessons ?? []) as Option[]} />
          <GroupRoster groupId={record.id} />
        </>
      )}
    </>
  )
}

/** Teachers of a group, each for one lesson or for all of them. */
function GroupTeachers({ groupId, lessons }: { groupId: number; lessons: Option[] }) {
  const { t } = useTranslation()
  const { hasAuthority } = useSession()
  const canEdit = hasAuthority('structure_edit')
  const queryClient = useQueryClient()
  const teachers = usePeopleOptions('v1/teachers', canEdit)
  const [draft, setDraft] = useState<RecordData>({ teacher: null, lesson: null })
  const [error, setError] = useState('')
  const endpoint = `${ENDPOINT}/${groupId}/teachers`

  const assign = async () => {
    setError('')
    try {
      await api.post(endpoint, { teacherId: draft.teacher, lessonId: draft.lesson ?? null })
      setDraft({ teacher: null, lesson: null })
      await queryClient.invalidateQueries({ queryKey: ['records', endpoint] })
      await queryClient.invalidateQueries({ queryKey: ['lookup'] })
    } catch (failure) {
      setError(apiErrorMessage(failure) || t('Something went wrong, please try again'))
    }
  }
  const fields: FieldConfig[] = [
    { id: 'teacher', type: 'select', label: t('Teacher'), options: teachers, colSize: 5 },
    { id: 'lesson', type: 'select', label: t('Lesson'), options: lessons.map(({ id, title }) => ({ id, title })), hint: t('Empty: every lesson'), colSize: 5 },
  ]

  return (
    <section className="mv-mt-8" aria-labelledby="group-teachers">
      <h2 id="group-teachers" className="mv-heading-m">{t('Teachers')}</h2>
      <ResourceList
        endpoint={endpoint}
        paged={false}
        columns={[
          { key: 'teacher.title', title: t('Teacher') },
          { key: 'lesson.title', title: t('Lesson'), format: value => (value ? String(value) : t('Every lesson')) },
        ]}
        allowDelete={canEdit}
        emptyText={t('No teachers assigned')}
      >
        {canEdit && (
          <div className="mv-card mv-card--border mv-card__body mv-mb-4">
            <Grid container spacing={2} alignItems="flex-start">
              {fields.map(field => (
                <Grid key={field.id} size={{ xs: 12, md: field.colSize }}>
                  <FieldInput field={{ clearable: true, ...field }} value={draft[field.id]} record={draft}
                    onChange={value => setDraft(current => ({ ...current, [field.id]: value }))} />
                </Grid>
              ))}
              <Grid size={{ xs: 12, md: 2 }}>
                <Button variant="contained" startIcon={<AddIcon />} disabled={draft.teacher == null} onClick={assign} sx={{ mt: 1 }}>
                  {t('Assign')}
                </Button>
              </Grid>
            </Grid>
            <ErrorSummary message={error} />
          </div>
        )}
      </ResourceList>
    </section>
  )
}

/** Who attends a group on a day (kept in the URL as ?on=…, default today); students are enrolled and withdrawn here. */
function GroupRoster({ groupId }: { groupId: number }) {
  const { t } = useTranslation()
  const { hasAuthority } = useSession()
  const canEdit = hasAuthority('students_edit')
  const queryClient = useQueryClient()
  const [draft, setDraft] = useState<RecordData>({ student: null, date: isoDate() })
  const [error, setError] = useState('')
  const endpoint = `${ENDPOINT}/${groupId}/students`
  const students = useQuery({
    queryKey: ['lookup', 'v1/students', { enabled: true }],
    queryFn: async () => (await api.get<Page<StudentView>>('v1/students', { params: { enabled: true, size: ALL } })).data.content,
    enabled: canEdit,
    staleTime: 10 * 60_000,
  })
  const studentOptions = (students.data ?? []).map(student => ({ id: student.id, title: `${student.lastName} ${student.firstName}` }))
    .sort((a, b) => a.title.localeCompare(b.title))

  const run = async (request: () => Promise<unknown>) => {
    setError('')
    try {
      await request()
      await queryClient.invalidateQueries({ queryKey: ['records', endpoint] })
      await queryClient.invalidateQueries({ queryKey: ['lookup'] })
      return true
    } catch (failure) {
      setError(apiErrorMessage(failure) || t('Something went wrong, please try again'))
      return false
    }
  }
  const enroll = async () => {
    if (await run(() => api.post(endpoint, { studentId: draft.student, enrolledOn: draft.date || null }))) {
      setDraft(current => ({ ...current, student: null }))
    }
  }
  const fields: FieldConfig[] = [
    { id: 'student', type: 'select', label: t('Student'), options: studentOptions, colSize: 6 },
    { id: 'date', type: 'date', label: t('Date of the change'), hint: t('Enrollment or withdrawal date'), colSize: 3 },
  ]

  return (
    <section className="mv-mt-8" aria-labelledby="group-roster">
      <h2 id="group-roster" className="mv-heading-m">{t('Students')}</h2>
      <ResourceList
        endpoint={endpoint}
        paged={false}
        filters={[{ id: 'on', type: 'date', label: t('Attending on'), hint: t('Empty: today'), colSize: 4 }]}
        rowKey={row => row.id}
        columns={[
          { key: 'student.title', title: t('Student') },
          { key: 'enrolledOn', title: t('Enrolled on'), format: 'date' },
          { key: 'leftOn', title: t('Left on'), format: 'date' },
        ]}
        rowActions={canEdit ? [{
          title: tKey('Withdraw'), icon: <LogoutOutlinedIcon />, variant: 'outlined', color: 'error',
          show: row => !row.leftOn,
          onClick: async row => {
            await run(() => api.post(`${endpoint}/${row.student.id}/withdraw`, { leftOn: draft.date || null }))
          },
        }] : []}
        emptyText={t('No students attend this group')}
      >
        {canEdit && (
          <div className="mv-card mv-card--border mv-card__body mv-mb-4">
            <Grid container spacing={2} alignItems="flex-start">
              {fields.map(field => (
                <Grid key={field.id} size={{ xs: 12, md: field.colSize }}>
                  <FieldInput field={{ clearable: true, ...field }} value={draft[field.id]} record={draft}
                    onChange={value => setDraft(current => ({ ...current, [field.id]: value }))} />
                </Grid>
              ))}
              <Grid size={{ xs: 12, md: 3 }}>
                <Button variant="contained" startIcon={<AddIcon />} disabled={draft.student == null} onClick={enroll} sx={{ mt: 1 }}>
                  {t('Enroll')}
                </Button>
              </Grid>
            </Grid>
            <ErrorSummary message={error} />
          </div>
        )}
      </ResourceList>
    </section>
  )
}
