import type { CSSProperties } from 'react'
import { useTranslation } from 'react-i18next'
import FormHelperText from '@mui/material/FormHelperText'
import FormField from './FormField'
import { fieldError } from './fieldUtils'
import type { Entity, FieldConfig } from './types'

interface Props {
  field: FieldConfig
  rows: Entity[]
  onChange: (rows: Entity[]) => void
  locked: boolean
  error?: string
}

/**
 * An editable table of rows (a class roster, the grades of a test): each column is itself a field of the row,
 * validated as the user types. On narrow screens a row stacks its cells.
 */
export default function GridField({ field, rows, onChange, locked, error }: Props) {
  const { t } = useTranslation()
  const columns = (field.columns ?? []).filter(column => !column.hidden)
  const style = { '--mv-grid-columns': columns.map(column => column.width ?? 'minmax(140px, 1fr)').join(' ') } as CSSProperties
  const labelId = `field-${field.id}-label`

  const update = (index: number, id: string, value: unknown) =>
    onChange(rows.map((row, i) => (i === index ? { ...row, [id]: value } : row)))

  return (
    <div className="mv-grid-field">
      {field.label && <div id={labelId} className="mv-grid-field__label">{field.label}</div>}
      {rows.length ? (
        <ul className="mv-roster" aria-labelledby={field.label ? labelId : undefined}>
          <li className="mv-roster__head" style={style} aria-hidden="true">
            {columns.map(column => <span key={column.id}>{column.label}</span>)}
          </li>
          {rows.map((row, index) => {
            const name = field.rowLabel ? String(row[field.rowLabel] ?? '') : String(index + 1)
            return (
              <li key={String(field.rowKey ? row[field.rowKey] : index)} className="mv-roster__row" style={style}>
                {columns.map(column => (
                  <div key={column.id} className="mv-roster__cell">
                    <FormField compact field={locked ? { ...column, disabled: true } : column} entity={row}
                      onChange={(id, value) => update(index, id, value)} error={locked ? '' : fieldError(column, row)}
                      ariaLabel={column.label ? `${column.label} ${name}` : name} />
                  </div>
                ))}
              </li>
            )
          })}
        </ul>
      ) : (
        <p className="mv-body mv-light">{field.noDataText ?? t('No records')}</p>
      )}
      {error && <FormHelperText error>{error}</FormHelperText>}
      {field.hint && <p className="mv-body-s">{field.hint}</p>}
    </div>
  )
}
