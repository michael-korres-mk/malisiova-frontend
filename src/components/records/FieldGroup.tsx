import type { ReactNode } from 'react'
import { useFormContext, useWatch } from 'react-hook-form'
import { useTranslation } from 'react-i18next'
import Button from '@mui/material/Button'
import Grid from '@mui/material/Grid'
import FieldRenderer from './FieldRenderer'
import { isFieldActive } from './fields'
import { applyRecord } from './useRecordForm'
import type { FieldConfig, GroupAction, RecordData } from './types'

interface Props {
  title?: string
  description?: string
  fields: FieldConfig[]
  /** Toolbar: a status line and actions that return an updated record. */
  summary?: (record: RecordData) => ReactNode
  actions?: GroupAction[]
  readOnly?: boolean
}

/** A titled group of fields of the surrounding form, on a 12-column grid (each field's colSize on medium screens and up). */
export default function FieldGroup({ title, description, fields, summary, actions = [], readOnly }: Props) {
  const { t } = useTranslation()
  const form = useFormContext<RecordData>()
  const record = useWatch({ control: form.control }) as RecordData
  const visible = fields.filter(field => isFieldActive(field, record))
  if (!visible.length && !description) return null
  const tools = readOnly ? [] : actions
  const status = summary?.(record)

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
                <Button key={action.title} variant="outlined" startIcon={action.icon} disabled={action.disabled?.(record)}
                  onClick={() => applyRecord(form, action.onClick(form.getValues()))}>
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
              <FieldRenderer field={field} record={record} />
            </Grid>
          ))}
        </Grid>
      )}
    </section>
  )
}
