import { useState } from 'react'
import { useNavigate } from '@tanstack/react-router'
import { useTranslation } from 'react-i18next'
import Button from '@mui/material/Button'
import ArrowForwardIcon from '@mui/icons-material/ArrowForward'
import { selectStudent, useSession } from '@/lib/session'
import FormSection from '@/components/entity/FormSection'
import type { Entity, FieldConfig } from '@/components/entity/types'

/** A guardian chooses which child to view; every parent screen is about that child. */
export default function StudentSelect() {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const { profile, student } = useSession()
  const students = profile?.students ?? []
  const [entity, setEntity] = useState<Entity>({ student: student?.id ?? null })

  const fields: FieldConfig[] = [{
    id: 'student', type: 'radio', label: t('Student Select'), required: true,
    options: students.map(s => ({ id: s.id, title: `${s.lastName} ${s.firstName}` })),
  }]

  const proceed = () => {
    const chosen = students.find(s => s.id === entity.student)
    if (!chosen) return
    selectStudent(chosen)
    navigate({ to: '/guardian' })
  }

  return (
    <section className="mv-page">
      <FormSection fields={fields} entity={entity} onChange={(id, value) => setEntity(current => ({ ...current, [id]: value }))} />
      <div className="mv-button-group">
        <Button variant="contained" endIcon={<ArrowForwardIcon />} disabled={entity.student == null} onClick={proceed}>{t('Continue')}</Button>
      </div>
    </section>
  )
}
