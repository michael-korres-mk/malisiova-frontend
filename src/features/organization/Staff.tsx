import { useTranslation } from 'react-i18next'
import { useQueryClient } from '@tanstack/react-query'
import { useSession } from '@/lib/session'
import { tKey } from '@/lib/i18n'
import { useLookup } from '@/lib/lookups'
import ResourceList from '@/components/records/ResourceList'
import RecordForm from '@/components/records/RecordForm'
import { modeOf, useRecordForm } from '@/components/records/useRecordForm'
import type { RecordSearch } from '@/components/records/searchParams'
import type { FieldConfig, RecordData } from '@/components/records/types'
import { idOf, loadFromList } from './forms'
import type { MembershipView, Ref, StaffView } from './types'

const STAFF = 'v1/staff'
const CENTER_ROLES = 'v1/staff/roles'

const currentRoles = (roles: MembershipView[] = []) => roles.filter(role => role.current).map(role => role.role)

/** The staff of the active center and their roles there (phase R, slice R3; ORG-CTR-001, ORG-ROL-001). */
export function StaffList() {
  const { t } = useTranslation()
  const { hasAuthority, activeCenter } = useSession()
  const canEdit = hasAuthority('users_edit')
  return (
    <ResourceList
      className="mv-page"
      endpoint={STAFF}
      paged={false}
      select={data => [...(data as unknown as StaffView[])]
        .filter(person => currentRoles(person.roles).length > 0)
        .sort((a, b) => `${a.lastName} ${a.firstName}`.localeCompare(`${b.lastName} ${b.firstName}`)) as unknown as RecordData[]}
      title={t('Staff')}
      description={activeCenter?.title}
      backLink={{ to: '/admin/organization' }}
      columns={[
        { key: 'lastName', title: t('Last name') },
        { key: 'firstName', title: t('First name') },
        { key: 'roles', title: t('Roles'), format: value => currentRoles(value as MembershipView[]).map(role => role.title).join(', ') },
        { key: 'email', title: t('Email') },
      ]}
      createLink={canEdit ? { to: '/admin/staff-edit/{-$id}', search: { mode: 'new' } } : undefined}
      createTitle={tKey('New staff member')}
      editLink={canEdit ? row => ({ to: '/admin/staff-edit/{-$id}', params: { id: String(row.id) } }) : undefined}
    />
  )
}

/**
 * A new staff member of the active center (their account is matched by username on first sign-in), or the roles of
 * an existing one there. Roles left out end yesterday; their history stays.
 */
export function StaffEdit({ id, search }: { id?: string; search: RecordSearch }) {
  const { t } = useTranslation()
  const queryClient = useQueryClient()
  const roles = useLookup<Ref>(CENTER_ROLES)
  const editor = useRecordForm({
    endpoint: STAFF,
    id,
    load: id ? loadFromList(STAFF, id) : undefined,
    loadKey: [id],
    initial: { firstName: '', lastName: '', username: '', email: '', mobile: '', roles: [], validFrom: null },
    toForm: person => ({ ...person, roles: currentRoles(person.roles), validFrom: null }),
    toRequest: ({ firstName, lastName, username, email, mobile, roles: picked, validFrom }) => {
      const roleIds = (picked ?? []).map(idOf).filter((roleId: number | null) => roleId != null)
      return id
        ? { roleIds, validFrom: validFrom || null }
        : { firstName: firstName?.trim(), lastName: lastName?.trim(), username: username?.trim(), email: email || null,
            mobile: mobile || null, roleIds, validFrom: validFrom || null }
    },
    savePath: id ? `${STAFF}/${id}/roles` : STAFF,
    saveMethod: id ? 'put' : 'post',
  })
  const fields: FieldConfig[] = [
    { id: 'lastName', type: 'text', label: t('Last name'), required: true, maxLength: 100, colSize: 6, disabled: !!id },
    { id: 'firstName', type: 'text', label: t('First name'), required: true, maxLength: 100, colSize: 6, disabled: !!id },
    { id: 'username', type: 'text', label: t('Username'), required: true, maxLength: 100, colSize: 6, disabled: !!id },
    { id: 'email', type: 'email', label: t('Email'), colSize: 6, disabled: !!id },
    { id: 'mobile', type: 'text', label: t('Mobile'), colSize: 6, disabled: !!id },
    { id: 'roles', type: 'select', object: true, multiple: true, required: true, label: t('Roles at this center'),
      options: (roles.data ?? []).map(({ id: roleId, title }) => ({ id: roleId, title })) },
    { id: 'validFrom', type: 'date', label: t('Roles from'), colSize: 6 },
  ]
  return (
    <RecordForm
      caption={t('Staff')}
      title={t('Staff member(gen)')}
      listLink={{ to: '/admin/staff-list' }}
      mode={modeOf(id, search)}
      editor={{
        ...editor,
        save: async (transform?: (body: RecordData) => RecordData) => {
          const saved = await editor.save(transform)
          await queryClient.invalidateQueries({ queryKey: ['lookup'] })
          return saved
        },
      }}
      groups={[{ fields }]}
    />
  )
}
