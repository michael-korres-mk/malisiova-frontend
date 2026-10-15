import { useTranslation } from 'react-i18next'
import DrawOutlinedIcon from '@mui/icons-material/DrawOutlined'
import api from '@/lib/api'
import { useSession } from '@/lib/session'
import { successToast, toastApiError } from '@/lib/toast'
import EntityList from '@/components/entity/EntityList'
import EntityPage from '@/components/entity/EntityPage'
import FormSection from '@/components/entity/FormSection'
import { useEntityEditor, modeOf, type EntitySearch } from '@/components/entity/useEntityEditor'
import type { ColumnConfig, Entity, FieldConfig } from '@/components/entity/types'
import { idsOf, useSchoolOptions } from '@/features/academics/schoolOptions'
import LinearProgress from '@mui/material/LinearProgress'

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

  const acknowledge = async (row: Entity) => {
    try {
      await api.post(`announcements/${row.id}/acknowledge`, { studentId: student!.id })
      successToast(t('Acknowledged'))
    } catch (error) {
      toastApiError(error)
    }
  }

  return (
    <EntityList
      className="mv-page"
      endpoint="announcements"
      title={t('Announcements - Notifications School Unit')}
      backLink={{ to: `/${area}` as const }}
      columns={columns}
      query={area === 'admin' ? { school: profile?.school?.id } : { student: student?.id }}
      createLink={area === 'admin' ? { to: editPath(area), search: { insert: true } } : undefined}
      viewLink={row => ({ to: editPath(area), params: { id: String(row.id) }, search: { view: true } })}
      viewTitle="Announcement"
      // The staff "Response list" action is hidden for now; its page (/admin/announcements-responses/$id) still exists.
      rowActions={area === 'guardian' ? [{
        title: 'Acknowledged',
        icon: <DrawOutlinedIcon />,
        color: 'success',
        disabled: row => !!row.acknowledgement,
        onClick: acknowledge,
      }] : []}
    />
  )
}

function useAnnouncementFields(entity: Entity, area: Area, insert: boolean): FieldConfig[] {
  const { t } = useTranslation()
  const school = useSchoolOptions(area === 'admin')
  const departmentOptions = insert ? school.departmentsOfClasses(idsOf(entity.class)) : school.departmentOptions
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

export function AnnouncementEdit({ area, id, search }: { area: Area; id?: string; search: EntitySearch }) {
  const { t } = useTranslation()
  const mode = area === 'guardian' ? 'view' : modeOf(id, search)
  const editor = useEntityEditor({ endpoint: 'announcements', id, duplicate: search.duplicate })
  const fields = useAnnouncementFields(editor.entity, area, mode === 'insert')

  return (
    <EntityPage
      caption={t('Announcements - Notifications')}
      title={t('Announcement - Notification(gen)')}
      listLink={{ to: listPath(area) }}
      mode={mode}
      editor={editor}
      sections={[{ title: t('Basic Information'), fields }]}
      // Changing the classes clears the departments chosen for them.
      onFieldChange={(field, _value, entity) => (field === 'class' ? { ...entity, departments: [] } : entity)}
    />
  )
}

/** Who has acknowledged an announcement (staff). */
export function AnnouncementResponses({ id }: { id: string }) {
  const { t } = useTranslation()
  const editor = useEntityEditor({ endpoint: 'announcements', id })
  const fields: FieldConfig[] = [
    { id: 'title', type: 'text', label: t('Announcement Title'), disabled: true },
    { id: 'publishDate', type: 'datetime-local', label: t('Announcement Date'), disabled: true },
    { id: 'description', type: 'richtext', label: t('Announcement Details'), disabled: true },
  ]
  return (
    <div className="mv-page">
      <h1 className="mv-heading-l">
        <span className="mv-caption-l">{t('Announcements - Notifications')}</span>
        {t('Response List')}
      </h1>
      {editor.loading ? <LinearProgress /> : <FormSection fields={fields} entity={editor.entity} onChange={() => undefined} />}
      <EntityList
        className="mv-mt-8"
        endpoint="announcements"
        path={`announcements/${id}/recipients`}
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
        ]}
      />
    </div>
  )
}
