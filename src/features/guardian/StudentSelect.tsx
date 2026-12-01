import { FormProvider, useForm, useWatch } from 'react-hook-form'
import { useNavigate } from '@tanstack/react-router'
import { useTranslation } from 'react-i18next'
import Button from '@mui/material/Button'
import ArrowForwardIcon from '@mui/icons-material/ArrowForward'
import { selectStudent, useSession } from '@/lib/session'
import FieldGroup from '@/components/records/FieldGroup'
import type { FieldConfig, RecordData } from '@/components/records/types'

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
      <FormProvider {...form}>
        <FieldGroup fields={fields} />
      </FormProvider>
      <div className="mv-button-group">
        <Button variant="contained" endIcon={<ArrowForwardIcon />} disabled={chosenId == null} onClick={proceed}>{t('Continue')}</Button>
      </div>
    </section>
  )
}
