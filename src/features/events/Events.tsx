import { useTranslation } from 'react-i18next'
import LinearProgress from '@mui/material/LinearProgress'
import DrawOutlinedIcon from '@mui/icons-material/DrawOutlined'
import ChecklistIcon from '@mui/icons-material/Checklist'
import api from '@/lib/api'
import { apiDateTime } from '@/lib/format'
import { useSession } from '@/lib/session'
import { successToast, toastApiError } from '@/lib/toast'
import EntityList from '@/components/entity/EntityList'
import EntityPage from '@/components/entity/EntityPage'
import FormSection from '@/components/entity/FormSection'
import { useEntityEditor, modeOf, type EntitySearch } from '@/components/entity/useEntityEditor'
import type { Entity, FieldConfig, RowAction } from '@/components/entity/types'
import { idsOf, useSchoolOptions } from '@/features/academics/schoolOptions'
import type { Area } from '@/features/announcements/Announcements'

const listPath = (area: Area) => `/${area}/events-list` as const
const editPath = (area: Area) => `/${area}/events-edit/{-$id}` as const
const EVENT_TYPES = ['SCHOOL_EVENT', 'SCHOOL_TRIP', 'SCHOOL_TRIP_WALK', 'SCHOOL_TRIP_DAY_TRIP', 'SCHOOL_TRIP_MULTIDAY_TRIP']

/** Events of the center (staff, with each event's response list) or of the selected child (guardian, to acknowledge). */
export function EventsList({ area }: { area: Area }) {
  const { t } = useTranslation()
  const { profile, student } = useSession()

  const acknowledge = async (row: Entity) => {
    try {
      await api.post(`events/${row.id}/acknowledge`, { studentId: student!.id })
      successToast(t('Acknowledged'))
    } catch (error) {
      toastApiError(error)
    }
  }

  const guardianActions: RowAction[] = ['STATEMENT', 'APPROVAL'].map(type => ({
    title: type === 'STATEMENT' ? 'Acknowledged(statement)' : 'Acknowledged(approval)',
    icon: <DrawOutlinedIcon />,
    color: 'success',
    show: row => row.participationType === type,
    disabled: row => !!row.acknowledgement,
    onClick: acknowledge,
  }))
  const staffActions: RowAction[] = [{
    title: 'Response List',
    icon: <ChecklistIcon />,
    color: 'success',
    link: row => ({ to: '/admin/events-responses/$id', params: { id: String(row.id) } }),
  }]

  return (
    <EntityList
      className="mv-page"
      endpoint="events"
      title={t('Events')}
      backLink={{ to: `/${area}` as const }}
      columns={[
        { key: 'title', title: t('Event Title') },
        { key: 'startDate', title: t('StartDate Event'), format: 'date' },
        { key: 'organizer', title: t('Event Organizer') },
        { key: 'declarationDeadline', title: t('Declaration Deadline'), format: 'date' },
        { key: 'withdrawalDeadline', title: t('Withdrawal Deadline'), format: 'date' },
      ]}
      query={area === 'admin' ? { school: profile?.school?.id } : { student: student?.id }}
      createLink={area === 'admin' ? { to: editPath(area), search: { insert: true } } : undefined}
      viewLink={row => ({ to: editPath(area), params: { id: String(row.id) }, search: { view: true } })}
      viewTitle="Event"
      rowActions={area === 'admin' ? staffActions : guardianActions}
    />
  )
}

export function EventEdit({ area, id, search }: { area: Area; id?: string; search: EntitySearch }) {
  const { t } = useTranslation()
  const { student } = useSession()
  const mode = area === 'guardian' ? 'view' : modeOf(id, search)
  const school = useSchoolOptions(area === 'admin')
  const editor = useEntityEditor({
    endpoint: 'events',
    id,
    duplicate: search.duplicate,
    loadParams: area === 'guardian' ? { student: student?.id } : undefined,
    // The event belongs to the center; dates go out in the API's local format.
    dataTransformation: entity => ({
      ...entity,
      school: { id: school.schoolId },
      publishDate: apiDateTime(entity.publishDate),
      startDate: apiDateTime(entity.startDate),
      endDate: apiDateTime(entity.endDate),
      declarationDeadline: apiDateTime(entity.declarationDeadline),
      withdrawalDeadline: apiDateTime(entity.withdrawalDeadline),
    }),
  })
  const departmentOptions = mode === 'insert' ? school.departmentsOfClasses(idsOf(editor.entity.class)) : school.departmentOptions

  const fields: FieldConfig[] = [
    { id: 'title', type: 'textarea', label: t('Event Title'), required: true },
    { id: 'eventType', type: 'select', label: t('Event Type'), required: true, colSize: 6, options: EVENT_TYPES.map(type => ({ id: type, title: t(type) })) },
    {
      id: 'participationType', type: 'select', label: t('Participation Type'), required: true, colSize: 6,
      options: [{ id: 'APPROVAL', title: t('APPROVAL') }, { id: 'STATEMENT', title: t('STATEMENT') }],
    },
    // Parents see the event from this moment on (it can't be in the past, nor after the start or the deadlines).
    { id: 'publishDate', type: 'datetime-local', label: t('Publish Date'), required: true },
    { id: 'startDate', type: 'datetime-local', label: t('StartDate Event'), required: true, colSize: 6 },
    { id: 'endDate', type: 'datetime-local', label: t('EndDate Event'), required: true, colSize: 6 },
    { id: 'organizer', type: 'text', label: t('Event Organizer'), required: true },
    { id: 'declarationDeadline', type: 'datetime-local', label: t('Declaration Deadline'), required: true, colSize: 6 },
    { id: 'withdrawalDeadline', type: 'datetime-local', label: t('Withdrawal Deadline'), required: true, colSize: 6 },
    { id: 'class', type: 'select', object: true, multiple: true, label: t('Grade level'), options: school.classOptions, hidden: area === 'guardian' },
    { id: 'departments', type: 'select', object: true, multiple: true, label: t('Department'), options: departmentOptions, hidden: area === 'guardian' },
    { id: 'description', type: 'richtext', label: t('Event Details'), required: true },
  ]

  return (
    <EntityPage
      caption={t('Event')}
      title={t('Event(gen)')}
      listLink={{ to: listPath(area) }}
      mode={mode}
      editor={editor}
      sections={[{ title: t('Basic Information'), fields }]}
      onFieldChange={(field, _value, entity) => (field === 'class' ? { ...entity, departments: [] } : entity)}
    />
  )
}

/** Which parents acknowledged an event, with their comments (staff). */
export function EventResponses({ id }: { id: string }) {
  const { t } = useTranslation()
  const editor = useEntityEditor({ endpoint: 'events', id })
  const fields: FieldConfig[] = [
    { id: 'title', type: 'text', label: t('Event Title'), disabled: true },
    { id: 'startDate', type: 'datetime-local', label: t('StartDate Event'), disabled: true, colSize: 6 },
    { id: 'organizer', type: 'text', label: t('Event Organizer'), disabled: true, colSize: 6 },
  ]
  return (
    <div className="mv-page">
      <h1 className="mv-heading-l">
        <span className="mv-caption-l">{t('Events')}</span>
        {t('Response List')}
      </h1>
      {editor.loading ? <LinearProgress /> : <FormSection fields={fields} entity={editor.entity} onChange={() => undefined} />}
      <EntityList
        className="mv-mt-8"
        endpoint="events"
        path={`events/${id}/recipients`}
        backLink={{ to: listPath('admin') }}
        defaultSort={{ key: 'guardianName', order: 'asc' }}
        filters={[{
          id: 'acknowledge', type: 'select', label: t('Response List'),
          options: [{ id: false, title: t('Have not acknowledged') }, { id: true, title: t('Have acknowledged') }],
        }]}
        columns={[
          { key: 'guardianName', title: t('Parent') },
          { key: 'studentName', title: t('Student') },
          { key: 'acknowledgement', title: t('Acknowledged'), format: 'yesno', sortable: false },
          { key: 'guardianComments', title: t('Comment'), sortable: false },
        ]}
      />
    </div>
  )
}
