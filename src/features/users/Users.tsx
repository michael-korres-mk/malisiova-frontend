import { useTranslation } from 'react-i18next'
import BackLink from '@/components/common/BackLink'
import { ButtonLink } from '@/components/common/ButtonLink'
import ResourceList from '@/components/records/ResourceList'
import RecordForm from '@/components/records/RecordForm'
import { useRecordForm, modeOf } from '@/components/records/useRecordForm'
import type { RecordSearch } from '@/components/records/searchParams'
import type { FieldConfig } from '@/components/records/types'

/** Entry page of user administration: a new user or the list. */
export function UsersIntro() {
  const { t } = useTranslation()
  return (
    <div className="mv-page">
      <BackLink to="/" />
      <h1 className="mv-heading-xl">{t('Users')}</h1>
      <p className="mv-body mv-card mv-card--border mv-card__body">{t('User management')}</p>
      <div className="mv-button-group">
        <ButtonLink to="/users-edit/{-$id}" search={{ mode: 'new' }} variant="contained">{t('New user')}</ButtonLink>
        <ButtonLink to="/users-list" variant="outlined">{t('User list')}</ButtonLink>
      </div>
    </div>
  )
}

export function UsersList() {
  const { t } = useTranslation()
  return (
    <ResourceList
      className="mv-page"
      endpoint="users"
      title={t('Users')}
      backLink={{ to: '/users' }}
      columns={[
        { key: 'id', title: t('ID') },
        { key: 'firstName', title: t('First name') },
        { key: 'lastName', title: t('Last name') },
        { key: 'email', title: t('E-mail') },
        { key: 'enabled', title: t('Active'), format: 'boolean' },
        { key: 'creationDate', title: t('Date'), format: 'date' },
      ]}
      createLink={{ to: '/users-edit/{-$id}', search: { mode: 'new' } }}
      viewLink={row => ({ to: '/users-edit/{-$id}', params: { id: String(row.id) }, search: { mode: 'view' } })}
      editLink={row => ({ to: '/users-edit/{-$id}', params: { id: String(row.id) } })}
      allowDelete
    />
  )
}

export function UserEdit({ id, search }: { id?: string; search: RecordSearch }) {
  const { t } = useTranslation()
  const editor = useRecordForm({ endpoint: 'users', id, copy: search.mode === 'copy', initial: { enabled: true } })
  const fields: FieldConfig[] = [
    { id: 'firstName', type: 'text', label: t('First name'), required: true, colSize: 6 },
    { id: 'lastName', type: 'text', label: t('Last name'), required: true, colSize: 6 },
    { id: 'afm', type: 'text', label: t('VAT number'), rules: ['greekVat'], required: true, colSize: 6 },
    { id: 'email', type: 'email', label: t('E-mail'), rules: ['email'], required: true, colSize: 6 },
    { id: 'enabled', type: 'checkbox', optionLabel: t('Active') },
  ]
  return (
    <RecordForm
      caption={t('User management')}
      title={t('User(gen)')}
      listLink={{ to: '/users-list' }}
      mode={modeOf(id, search)}
      editor={editor}
      groups={[{ title: t('Basic Information'), fields }]}
    />
  )
}
