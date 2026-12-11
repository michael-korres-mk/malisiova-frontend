import { useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { useSearch } from '@tanstack/react-router'
import { useTranslation } from 'react-i18next'
import Button from '@mui/material/Button'
import Grid from '@mui/material/Grid'
import LinkIcon from '@mui/icons-material/Link'
import LinkOffIcon from '@mui/icons-material/LinkOff'
import api, { apiErrorMessage } from '@/lib/api'
import { tKey } from '@/lib/i18n'
import { useSession } from '@/lib/session'
import ErrorSummary from '@/components/common/ErrorSummary'
import FieldInput from '@/components/records/FieldInput'
import ResourceList from '@/components/records/ResourceList'
import RecordForm from '@/components/records/RecordForm'
import { modeOf } from '@/components/records/useRecordForm'
import type { RecordSearch } from '@/components/records/searchParams'
import type { FieldConfig, RecordData } from '@/components/records/types'
import { useDepartmentOptions, useSchoolYearFilter } from '@/features/academics/schoolOptions'
import { idOf, useUserOptions, useV1Form } from './forms'
import { studentsListSearchSchema } from './search'
import type { EnrolmentView, StudentDetailView } from './types'

const ENDPOINT = 'v1/students'

/** Students of the centre: searched by name or registration number, school year, group and status. */
export function StudentsList() {
  const { t } = useTranslation()
  const { hasAuthority } = useSession()
  const canEdit = hasAuthority('students_edit')
  const { schoolYear } = studentsListSearchSchema.parse(useSearch({ strict: false }))
  const yearFilter = useSchoolYearFilter()
  const groups = useDepartmentOptions(schoolYear)

  return (
    <ResourceList
      className="mv-page"
      endpoint={ENDPOINT}
      path={ENDPOINT}
      title={t('Students')}
      backLink={{ to: '/admin/organization' }}
      filters={[
        { id: 'q', type: 'text', label: t('Search'), placeholder: t('Name or registration number'), colSize: 12 },
        yearFilter,
        { id: 'group', type: 'select', label: t('Group'), options: groups, colSize: 4, resetWith: 'schoolYear' },
        { id: 'enabled', type: 'select', label: t('Status'), colSize: 4,
          options: [{ id: true, title: t('Active') }, { id: false, title: t('Inactive') }] },
      ]}
      // The API lists students by surname and name; it takes no sort.
      columns={[
        { key: 'lastName', title: t('Last name'), sortable: false },
        { key: 'firstName', title: t('First name'), sortable: false },
        { key: 'registrationNumber', title: t('Registration number'), sortable: false },
        { key: 'birthDate', title: t('Birth date'), format: 'date', sortable: false },
        { key: 'enabled', title: t('Active'), format: 'boolean', sortable: false },
      ]}
      createLink={canEdit ? { to: '/admin/students-edit/{-$id}', search: { mode: 'new' } } : undefined}
      createTitle={tKey('New student')}
      viewLink={row => ({ to: '/admin/students-edit/{-$id}', params: { id: String(row.id) }, search: { mode: canEdit ? undefined : 'view' } })}
      viewTitle={canEdit ? tKey('Edit') : tKey('View')}
      pageSize={25}
    />
  )
}

const NAME_FIELDS = ['firstName', 'secondName', 'thirdName', 'lastName', 'secondLastName', 'fatherFirstName', 'motherFirstName', 'registrationNumber']
const trimmed = (value: unknown) => (typeof value === 'string' && value.trim() ? value.trim() : null)

/** A student's details; an existing student also shows the groups they attend in every year, and their guardians. */
export function StudentEdit({ id, search }: { id?: string; search: RecordSearch }) {
  const { t } = useTranslation()
  const { profile, hasAuthority } = useSession()
  const mode = hasAuthority('students_edit') ? modeOf(id, search) : 'view'
  const groups = useDepartmentOptions()
  const editor = useV1Form({
    endpoint: ENDPOINT,
    id,
    initial: { firstName: '', lastName: '', gender: null, birthDate: '', registrationNumber: '', enabled: true, groupIds: [] },
    toForm: data => {
      const { student, enrolments, guardians } = data as unknown as StudentDetailView
      return { ...student, enrolments, guardians }
    },
    toRequest: record => ({
      ...Object.fromEntries(NAME_FIELDS.map(field => [field, trimmed(record[field])])),
      birthDate: record.birthDate || null,
      gender: record.gender || null,
      enabled: !!record.enabled,
      schoolId: record.school?.id ?? profile?.school?.id ?? null,
      // Groups are chosen only when registering; later changes go through each group's roster.
      groupIds: id ? undefined : (record.groupIds ?? []).map(idOf),
    }),
  })
  const record = editor.record
  const isNew = mode === 'new'

  const fields: FieldConfig[] = [
    { id: 'lastName', type: 'text', label: t('Last name'), required: true, maxLength: 100, colSize: 6 },
    { id: 'firstName', type: 'text', label: t('First name'), required: true, maxLength: 100, colSize: 6 },
    { id: 'secondLastName', type: 'text', label: t('Second last name'), maxLength: 100, colSize: 6 },
    { id: 'secondName', type: 'text', label: t('Second name'), maxLength: 100, colSize: 6 },
    { id: 'fatherFirstName', type: 'text', label: t('Father name'), maxLength: 100, colSize: 6 },
    { id: 'motherFirstName', type: 'text', label: t('Mother name'), maxLength: 100, colSize: 6 },
    { id: 'gender', type: 'radio', label: t('Gender'), options: [{ id: 'FEMALE', title: t('FEMALE') }, { id: 'MALE', title: t('MALE') }], colSize: 6 },
    { id: 'birthDate', type: 'date', label: t('Birth date'), colSize: 6 },
    { id: 'registrationNumber', type: 'text', label: t('Registration number'), maxLength: 50, colSize: 6,
      hint: t('Parents use it to add their child') },
    { id: 'enabled', type: 'checkbox', optionLabel: t('Active'), colSize: 6 },
    { id: 'groupIds', type: 'select', multiple: true, label: t('Groups'), options: groups, hidden: !isNew,
      hint: t('Enrolled from today') },
  ]

  return (
    <>
      <RecordForm
        caption={t('Students')}
        title={t('Student(gen)')}
        listLink={{ to: '/admin/students-list' }}
        mode={mode}
        editor={editor}
        groups={[{ title: t('Basic Information'), fields }]}
      />
      {!isNew && record.id && (
        <>
          <StudentEnrolments studentId={record.id} />
          {record.guardians && <StudentGuardians studentId={record.id} />}
        </>
      )}
    </>
  )
}

/** The groups a student attends or attended, newest school year first. */
function StudentEnrolments({ studentId }: { studentId: number }) {
  const { t } = useTranslation()
  return (
    <section className="mv-mt-8" aria-labelledby="student-enrolments">
      <h2 id="student-enrolments" className="mv-heading-m">{t('Groups')}</h2>
      <p className="mv-body-s">{t('Student groups help')}</p>
      <ResourceList
        endpoint={ENDPOINT}
        path={`${ENDPOINT}/${studentId}`}
        paged={false}
        select={data => [...((data as unknown as StudentDetailView).enrolments ?? [])]
          .sort((a: EnrolmentView, b: EnrolmentView) => b.enrolledOn.localeCompare(a.enrolledOn)) as unknown as RecordData[]}
        columns={[
          { key: 'schoolYear.title', title: t('School Year') },
          { key: 'group.title', title: t('Group') },
          { key: 'kind', title: t('Kind'), format: 'translate' },
          { key: 'enrolledOn', title: t('Enrolled on'), format: 'date' },
          { key: 'leftOn', title: t('Left on'), format: 'date' },
        ]}
        emptyText={t('Not enrolled in any group')}
      />
    </section>
  )
}

/** A student's guardians: existing parent accounts are linked and unlinked here. */
function StudentGuardians({ studentId }: { studentId: number }) {
  const { t } = useTranslation()
  const { hasAuthority } = useSession()
  const canEdit = hasAuthority('students_edit')
  const queryClient = useQueryClient()
  const guardians = useUserOptions('GUARDIAN', canEdit)
  const [guardian, setGuardian] = useState<unknown>(null)
  const [error, setError] = useState('')
  const endpoint = `${ENDPOINT}/${studentId}/guardians`

  const change = async (request: () => Promise<unknown>) => {
    setError('')
    try {
      await request()
      await queryClient.invalidateQueries({ queryKey: ['records', ENDPOINT] })
      return true
    } catch (failure) {
      setError(apiErrorMessage(failure) || t('Something went wrong, please try again'))
      return false
    }
  }
  const link = async () => {
    if (await change(() => api.put(`${endpoint}/${guardian}`))) setGuardian(null)
  }
  const field: FieldConfig = { id: 'guardian', type: 'select', label: t('Parent account'), options: guardians, clearable: true }

  return (
    <section className="mv-mt-8" aria-labelledby="student-guardians">
      <h2 id="student-guardians" className="mv-heading-m">{t('Guardians')}</h2>
      <ResourceList
        endpoint={ENDPOINT}
        path={endpoint}
        paged={false}
        columns={[{ key: 'title', title: t('Parent') }]}
        rowActions={canEdit ? [{
          title: tKey('Unlink'), icon: <LinkOffIcon />, variant: 'outlined', color: 'error',
          onClick: async row => { await change(() => api.delete(`${endpoint}/${row.id}`)) },
        }] : []}
        emptyText={t('No guardians linked')}
      >
        {canEdit && (
          <div className="mv-card mv-card--border mv-card__body mv-mb-4">
            <Grid container spacing={2} alignItems="flex-start">
              <Grid size={{ xs: 12, md: 8 }}>
                <FieldInput field={field} value={guardian} onChange={setGuardian} />
              </Grid>
              <Grid size={{ xs: 12, md: 4 }}>
                <Button variant="contained" startIcon={<LinkIcon />} disabled={guardian == null} onClick={link} sx={{ mt: 1 }}>
                  {t('Link')}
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
