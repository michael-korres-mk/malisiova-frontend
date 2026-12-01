import { useTranslation } from 'react-i18next'
import DrawOutlinedIcon from '@mui/icons-material/DrawOutlined'
import api from '@/lib/api'
import { useSession } from '@/lib/session'
import { successToast, toastApiError } from '@/lib/toast'
import ResourceList from '@/components/records/ResourceList'
import RecordForm from '@/components/records/RecordForm'
import FieldGroup from '@/components/records/FieldGroup'
import { FormProvider } from 'react-hook-form'
import { useRecordForm, modeOf } from '@/components/records/useRecordForm'
import type { RecordSearch } from '@/components/records/searchParams'
import type { ColumnConfig, RecordData, FieldConfig } from '@/components/records/types'
import { idsOf, useSchoolOptions } from '@/features/academics/schoolOptions'
import LinearProgress from '@mui/material/LinearProgress'
import { tKey } from '@/lib/i18n'

export type Area = 'admin' | 'guardian'

const listPath = (area: Area) => `/${area}/announcements-list` as const
const editPath = (area: Area) => `/${area}/announcements-edit/{-$id}` as const

function useColumns(): ColumnConfig[] {
  const { t } = useTranslation()
  return [
    { key: 'title', title: t('Announcement') },
    { key: 'publishDate', title: t('Announcement Date'), format: 'date' },
    { key: 'type', title: t('Announcement Type'), format: 'translate' },
  ]
}

/** Announcements of the center (staff) or of the selected child's classes (guardian, with "acknowledged"). */
export function AnnouncementsList({ area }: { area: Area }) {
  const { t } = useTranslation()
  const { profile, student } = useSession()
  const columns = useColumns()

  const acknowledge = async (row: RecordData) => {
    try {
      await api.post(`announcements/${row.id}/acknowledge`, { studentId: student!.id })
      successToast(t('Acknowledged'))
    } catch (error) {
      toastApiError(error)
    }
  }

  return (
    <ResourceList
      className="mv-page"
      endpoint="announcements"
      title={t('Center announcements')}
      backLink={{ to: `/${area}` as const }}
      columns={columns}
      query={area === 'admin' ? { school: profile?.school?.id } : { student: student?.id }}
      createLink={area === 'admin' ? { to: editPath(area), search: { mode: 'new' } } : undefined}
      viewLink={row => ({ to: editPath(area), params: { id: String(row.id) }, search: { mode: 'view' } })}
      viewTitle={tKey('Announcement')}
      copyLink={area === 'admin' ? row => ({ to: editPath(area), params: { id: String(row.id) }, search: { mode: 'copy' } }) : undefined}
      // The staff "Response list" action is hidden for now; its page (/admin/announcements-responses/$id) still exists.
      rowActions={area === 'guardian' ? [{
        title: tKey('Acknowledged'),
        icon: <DrawOutlinedIcon />,
        color: 'success',
        disabled: row => !!row.acknowledgement,
        onClick: acknowledge,
      }] : []}
    />
  )
}

function useAnnouncementFields(record: RecordData, area: Area, isNew: boolean): FieldConfig[] {
  const { t } = useTranslation()
  const school = useSchoolOptions(area === 'admin')
  const departmentOptions = isNew ? school.departmentsOfClasses(idsOf(record.class)) : school.departmentOptions
  return [
    { id: 'title', type: 'textarea', label: t('Announcement Title'), required: true },
    { id: 'publishDate', type: 'datetime-local', label: t('Announcement Date'), required: true },
    { id: 'class', type: 'select', object: true, multiple: true, label: t('Grade level'), options: school.classOptions, hidden: area === 'guardian' },
    { id: 'departments', type: 'select', object: true, multiple: true, label: t('Department'), options: departmentOptions, hidden: area === 'guardian' },
    {
      id: 'type', type: 'select', label: t('Announcement Type'), required: true,
      options: [{ id: 'EXTRAORDINARY', title: t('EXTRAORDINARY') }, { id: 'SCHEDULED', title: t('SCHEDULED') }],
    },
    { id: 'description', type: 'richtext', label: t('Announcement Details'), required: true },
  ]
}

export function AnnouncementEdit({ area, id, search }: { area: Area; id?: string; search: RecordSearch }) {
  const { t } = useTranslation()
  const mode = area === 'guardian' ? 'view' : modeOf(id, search)
  const editor = useRecordForm({ endpoint: 'announcements', id, copy: search.mode === 'copy' })
  const fields = useAnnouncementFields(editor.record, area, mode === 'new')

  return (
    <RecordForm
      caption={t('Announcements')}
      title={t('Announcement(gen)')}
      listLink={{ to: listPath(area) }}
      mode={mode}
      editor={editor}
      groups={[{ title: t('Basic Information'), fields }]}
      // Changing the classes clears the departments chosen for them.
      onFieldChange={(field, _value, record) => (field === 'class' ? { ...record, departments: [] } : record)}
    />
  )
}

/** Who has acknowledged an announcement (staff). */
export function AnnouncementResponses({ id }: { id: string }) {
  const { t } = useTranslation()
  const editor = useRecordForm({ endpoint: 'announcements', id })
  const fields: FieldConfig[] = [
    { id: 'title', type: 'text', label: t('Announcement Title'), disabled: true },
    { id: 'publishDate', type: 'datetime-local', label: t('Announcement Date'), disabled: true },
    { id: 'description', type: 'richtext', label: t('Announcement Details'), disabled: true },
  ]
  return (
    <div className="mv-page">
      <h1 className="mv-heading-l">
        <span className="mv-caption-l">{t('Announcements')}</span>
        {t('Responses')}
      </h1>
      {editor.loading ? <LinearProgress /> : <FormProvider {...editor.form}><FieldGroup fields={fields} readOnly /></FormProvider>}
      <ResourceList
        className="mv-mt-8"
        endpoint="announcements"
        path={`announcements/${id}/recipients`}
        backLink={{ to: listPath('admin') }}
        defaultSort={{ key: 'guardianName', order: 'asc' }}
        filters={[{
          id: 'acknowledge', type: 'select', label: t('Responses'),
          options: [{ id: false, title: t('Have not acknowledged') }, { id: true, title: t('Have acknowledged') }],
        }]}
        columns={[
          { key: 'guardianName', title: t('Parent') },
          { key: 'studentName', title: t('Student') },
          { key: 'acknowledgement', title: t('Acknowledged'), format: 'yesno', sortable: false },
        ]}
      />
    </div>
  )
}
