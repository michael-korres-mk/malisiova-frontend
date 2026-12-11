import { useQueryClient } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import StarOutlineIcon from '@mui/icons-material/StarOutline'
import api from '@/lib/api'
import { useSession } from '@/lib/session'
import { tKey } from '@/lib/i18n'
import ResourceList from '@/components/records/ResourceList'
import RecordForm from '@/components/records/RecordForm'
import { modeOf } from '@/components/records/useRecordForm'
import type { RecordSearch } from '@/components/records/searchParams'
import type { FieldConfig, RecordData } from '@/components/records/types'
import { loadFromList, useV1Form } from './forms'

const ENDPOINT = 'v1/school-years'

/** School years, newest first; one of them is the current year, the one every screen works in by default. */
export function SchoolYearsList() {
  const { t } = useTranslation()
  const { hasAuthority } = useSession()
  const queryClient = useQueryClient()
  const canEdit = hasAuthority('general_mainparameter_edit')

  return (
    <ResourceList
      className="mv-page"
      endpoint={ENDPOINT}
      paged={false}
      select={data => [...(data as unknown as RecordData[])].sort((a, b) => String(b.startDate).localeCompare(String(a.startDate)))}
      title={t('School years')}
      description={t('School years help')}
      backLink={{ to: '/admin/organization' }}
      columns={[
        { key: 'title', title: t('Title') },
        { key: 'startDate', title: t('Start date'), format: 'date' },
        { key: 'endDate', title: t('End date'), format: 'date' },
        {
          key: 'current', title: t('Current'),
          format: value => (value ? <span className="mv-status mv-status--success">{t('Current year')}</span> : ''),
        },
        { key: 'enabled', title: t('Active'), format: 'boolean' },
      ]}
      createLink={hasAuthority('general_mainparameter_create') ? { to: '/admin/school-years-edit/{-$id}', search: { mode: 'new' } } : undefined}
      createTitle={tKey('New school year')}
      editLink={canEdit ? row => ({ to: '/admin/school-years-edit/{-$id}', params: { id: String(row.id) } }) : undefined}
      rowActions={canEdit ? [{
        title: tKey('Make current'), icon: <StarOutlineIcon />, variant: 'outlined',
        show: row => !row.current && row.enabled,
        onClick: async row => {
          await api.post(`${ENDPOINT}/${row.id}/make-current`)
          // The header and every group picker follow the current year.
          await queryClient.invalidateQueries({ queryKey: ['lookup'] })
        },
      }] : []}
      allowDelete={hasAuthority('general_mainparameter_delete')}
    />
  )
}

export function SchoolYearEdit({ id, search }: { id?: string; search: RecordSearch }) {
  const { t } = useTranslation()
  const editor = useV1Form({
    endpoint: ENDPOINT,
    id,
    load: id ? loadFromList(ENDPOINT, id) : undefined,
    loadKey: [id],
    initial: { title: '', startDate: '', endDate: '', enabled: true },
    toRequest: ({ title, startDate, endDate, enabled }) => ({ title: title?.trim(), startDate, endDate, enabled: !!enabled }),
  })
  const fields: FieldConfig[] = [
    { id: 'title', type: 'text', label: t('Title'), required: true, maxLength: 50, placeholder: '2026-2027' },
    { id: 'startDate', type: 'date', label: t('Start date'), required: true, colSize: 6 },
    { id: 'endDate', type: 'date', label: t('End date'), required: true, colSize: 6,
      validate: (value, record) => (value && record.startDate && String(value) <= String(record.startDate) ? t('Must be after the start date') : '') },
    { id: 'enabled', type: 'checkbox', optionLabel: t('Active') },
  ]
  return (
    <RecordForm
      caption={t('School years')}
      title={t('School year(gen)')}
      listLink={{ to: '/admin/school-years-list' }}
      mode={modeOf(id, search)}
      editor={editor}
      groups={[{ fields }]}
    />
  )
}
