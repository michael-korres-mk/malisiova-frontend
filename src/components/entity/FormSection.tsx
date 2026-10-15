import type { ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import Button from '@mui/material/Button'
import Grid from '@mui/material/Grid'
import FormField from './FormField'
import { isFieldActive } from './fieldUtils'
import type { Entity, FieldConfig, SectionAction } from './types'

interface Props {
  title?: string
  description?: string
  fields: FieldConfig[]
  entity: Entity
  onChange: (id: string, value: unknown) => void
  /** Errors to show (only for fields the user touched, or all after a save attempt). */
  errors?: Record<string, string>
  onBlur?: (id: string) => void
  /** Toolbar: a status line and actions that return an updated record (applied through onEntityChange). */
  summary?: (entity: Entity) => ReactNode
  actions?: SectionAction[]
  onEntityChange?: (entity: Entity) => void
  readOnly?: boolean
}

/** A titled group of fields on a 12-column grid (each field's colSize on medium screens and up). */
export default function FormSection({
  title, description, fields, entity, onChange, errors = {}, onBlur, summary, actions = [], onEntityChange, readOnly,
}: Props) {
  const { t } = useTranslation()
  const visible = fields.filter(field => isFieldActive(field, entity))
  if (!visible.length && !description) return null
  const tools = readOnly ? [] : actions
  const status = summary?.(entity)

  return (
    <section className="mv-form-section">
      {title && <h2 className="mv-heading-m">{title}</h2>}
      {description && <p className="mv-body mv-light">{description}</p>}
      {(status || tools.length > 0) && (
        <div className="mv-toolbar">
          <span className="mv-body-s" style={{ margin: 0 }}>{status}</span>
          {tools.length > 0 && (
            <div className="mv-row-actions">
              {tools.map(action => (
                <Button key={action.title} variant="outlined" startIcon={action.icon} disabled={action.disabled?.(entity)}
                  onClick={() => onEntityChange?.(action.onClick(entity))}>
                  {t(action.title)}
                </Button>
              ))}
            </div>
          )}
        </div>
      )}
      {visible.length > 0 && (
        <Grid container spacing={2}>
          {visible.map(field => (
            <Grid key={field.id} size={{ xs: 12, md: field.colSize ?? 12 }}>
              <FormField field={field} entity={entity} onChange={onChange} error={errors[field.id]} onBlur={() => onBlur?.(field.id)} />
            </Grid>
          ))}
        </Grid>
      )}
    </section>
  )
}
