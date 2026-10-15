import { useTranslation } from 'react-i18next'
import BackLink from '@/components/common/BackLink'
import { ButtonLink } from '@/components/common/ButtonLink'
import EntityList from '@/components/entity/EntityList'
import EntityPage from '@/components/entity/EntityPage'
import { useEntityEditor, modeOf, type EntitySearch } from '@/components/entity/useEntityEditor'
import type { FieldConfig } from '@/components/entity/types'

/** Entry page of user administration: new record or the list. */
export function UsersIntro() {
  const { t } = useTranslation()
  return (
    <div className="mv-page">
      <BackLink to="/" />
      <h1 className="mv-heading-xl">{t('Users')}</h1>
      <p className="mv-body mv-card mv-card--border mv-card__body">{t('User management')}</p>
      <div className="mv-button-group">
        <ButtonLink to="/users-edit/{-$id}" search={{ insert: true }} variant="contained">{t('New Record')}</ButtonLink>
        <ButtonLink to="/users-list" variant="outlined">{t('Records List')}</ButtonLink>
      </div>
    </div>
  )
}

export function UsersList() {
  const { t } = useTranslation()
  return (
    <EntityList
      className="mv-page"
      endpoint="users"
      title={t('Users')}
      backLink={{ to: '/users' }}
      columns={[
        { key: 'id', title: t('id') },
        { key: 'firstName', title: t('firstName') },
        { key: 'lastName', title: t('lastName') },
        { key: 'email', title: t('E-mail') },
        { key: 'enabled', title: t('Active'), format: 'boolean' },
        { key: 'creationDate', title: t('Date'), format: 'date' },
      ]}
      createLink={{ to: '/users-edit/{-$id}', search: { insert: true } }}
      viewLink={row => ({ to: '/users-edit/{-$id}', params: { id: String(row.id) }, search: { view: true } })}
      editLink={row => ({ to: '/users-edit/{-$id}', params: { id: String(row.id) } })}
      allowDelete
    />
  )
}

export function UserEdit({ id, search }: { id?: string; search: EntitySearch }) {
  const { t } = useTranslation()
  const editor = useEntityEditor({ endpoint: 'users', id, duplicate: search.duplicate, initial: { enabled: true } })
  const fields: FieldConfig[] = [
    { id: 'firstName', type: 'text', label: t('firstName'), required: true, colSize: 6 },
    { id: 'lastName', type: 'text', label: t('lastName'), required: true, colSize: 6 },
    { id: 'afm', type: 'text', label: t('afm'), rules: ['grvat'], required: true, colSize: 6 },
    { id: 'email', type: 'email', label: t('E-mail'), rules: ['email'], required: true, colSize: 6 },
    { id: 'enabled', type: 'checkbox', optionLabel: t('Active') },
  ]
  return (
    <EntityPage
      caption={t('User management')}
      title={t('User(gen)')}
      listLink={{ to: '/users-list' }}
      mode={modeOf(id, search)}
      editor={editor}
      sections={[{ title: t('Basic Information'), fields }]}
    />
  )
}
