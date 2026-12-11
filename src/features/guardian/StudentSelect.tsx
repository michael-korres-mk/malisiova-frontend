import { useState } from 'react'
import { FormProvider, useForm, useWatch } from 'react-hook-form'
import { useNavigate } from '@tanstack/react-router'
import { useTranslation } from 'react-i18next'
import Button from '@mui/material/Button'
import ArrowForwardIcon from '@mui/icons-material/ArrowForward'
import PersonAddOutlinedIcon from '@mui/icons-material/PersonAddOutlined'
import api, { apiErrorMessage } from '@/lib/api'
import { useLookup } from '@/lib/lookups'
import { loadProfile, selectStudent, useSession } from '@/lib/session'
import { successToast } from '@/lib/toast'
import ErrorSummary from '@/components/common/ErrorSummary'
import FieldGroup from '@/components/records/FieldGroup'
import type { FieldConfig, Option, RecordData } from '@/components/records/types'
import type { ClaimChildRequest, StudentView } from '@/features/organization/types'

/** A guardian chooses which child to view; every parent screen is about that child. */
export default function StudentSelect() {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const { profile, student } = useSession()
  const students = profile?.students ?? []
  const form = useForm<RecordData>({ defaultValues: { student: student?.id ?? null } })
  const chosenId = useWatch({ control: form.control, name: 'student' })

  const fields: FieldConfig[] = [{
    id: 'student', type: 'radio', label: t('Student Select'), required: true,
    options: students.map(s => ({ id: s.id, title: `${s.lastName} ${s.firstName}` })),
  }]

  const proceed = () => {
    const chosen = students.find(s => s.id === chosenId)
    if (!chosen) return
    selectStudent(chosen)
    navigate({ to: '/guardian' })
  }

  return (
    <section className="mv-page">
      {students.length > 0 ? (
        <>
          <FormProvider {...form}>
            <FieldGroup fields={fields} />
          </FormProvider>
          <div className="mv-button-group">
            <Button variant="contained" endIcon={<ArrowForwardIcon />} disabled={chosenId == null} onClick={proceed}>{t('Continue')}</Button>
          </div>
        </>
      ) : (
        <p className="mv-body mv-card mv-card--border mv-card__body">{t('No children linked yet')}</p>
      )}
      <ClaimChild onClaimed={id => form.setValue('student', id)} />
    </section>
  )
}

/** A guardian adds their child with the centre and the registration number the centre gave them. */
function ClaimChild({ onClaimed }: { onClaimed: (studentId: number) => void }) {
  const { t } = useTranslation()
  const { profile } = useSession()
  const own = profile?.schools?.length ? profile.schools : profile?.school ? [profile.school] : []
  // A guardian with no child yet may belong to no centre: then every centre is offered.
  const all = useLookup('structures/schools/list', undefined, own.length === 0)
  const schools = (own.length ? own : all.data ?? []).map(({ id, title }) => ({ id, title })) as Option[]
  const form = useForm<RecordData>({ defaultValues: { schoolId: null, registrationNumber: '' } })
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)

  const fields: FieldConfig[] = [
    { id: 'schoolId', type: 'select', label: t('Centre'), options: schools, required: true, autoSelect: true, colSize: 6 },
    { id: 'registrationNumber', type: 'text', label: t('Registration number'), required: true, maxLength: 50, colSize: 6,
      hint: t('Given to you by the centre') },
  ]

  const claim = form.handleSubmit(async values => {
    setError('')
    if (!values.schoolId || !String(values.registrationNumber ?? '').trim()) {
      setError(t('Choose the centre and enter the registration number'))
      return
    }
    setSaving(true)
    try {
      const request: ClaimChildRequest = { schoolId: Number(values.schoolId), registrationNumber: String(values.registrationNumber).trim() }
      const { data } = await api.post<StudentView>('v1/guardians/claim', request)
      await loadProfile()
      onClaimed(data.id)
      form.reset({ schoolId: values.schoolId, registrationNumber: '' })
      successToast(t('Child added'))
    } catch (failure) {
      setError(apiErrorMessage(failure) || t('Something went wrong, please try again'))
    } finally {
      setSaving(false)
    }
  })

  return (
    <section className="mv-mt-8" aria-labelledby="claim-child">
      <h2 id="claim-child" className="mv-heading-m">{t('Add a child')}</h2>
      <p className="mv-body-s">{t('Add a child help')}</p>
      <form noValidate onSubmit={event => { event.preventDefault(); void claim() }}>
        <FormProvider {...form}>
          <FieldGroup fields={fields} />
        </FormProvider>
        <ErrorSummary message={error} />
        <div className="mv-button-group">
          <Button type="submit" variant="outlined" startIcon={<PersonAddOutlinedIcon />} disabled={saving}>{t('Add child')}</Button>
        </div>
      </form>
    </section>
  )
}
