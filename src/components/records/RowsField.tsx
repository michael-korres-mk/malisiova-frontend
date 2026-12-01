import type { CSSProperties } from 'react'
import { useFieldArray, useFormContext, useFormState, useWatch } from 'react-hook-form'
import { useTranslation } from 'react-i18next'
import FormHelperText from '@mui/material/FormHelperText'
import FieldRenderer from './FieldRenderer'
import { fieldError } from './fields'
import type { FieldConfig, RecordData } from './types'

interface Props {
  field: FieldConfig
  /** The record the grid belongs to (for its own checks, e.g. "at least one row recorded"). */
  record: RecordData
  locked: boolean
}

/**
 * An editable table of rows (a class roster, the grades of a test), backed by `useFieldArray`: each column is itself
 * a field of the row, validated as the user types. On narrow screens a row stacks its cells.
 */
export default function RowsField({ field, record, locked }: Props) {
  const { t } = useTranslation()
  const { control } = useFormContext<RecordData>()
  const { fields: keyed } = useFieldArray({ control, name: field.id })
  const rows = (useWatch({ control, name: field.id }) ?? []) as RecordData[]
  const { submitCount, touchedFields, dirtyFields } = useFormState({ control, name: field.id })
  const columns = (field.columns ?? []).filter(column => !column.hidden)
  const style = { '--mv-grid-columns': columns.map(column => column.width ?? 'minmax(140px, 1fr)').join(' ') } as CSSProperties
  const labelId = `field-${field.id}-label`
  // The grid's own message (its first invalid cell, or its own check) follows the rows as they change, once one of
  // them was edited or a save was attempted.
  const edited = submitCount > 0 || !!touchedFields[field.id] || !!dirtyFields[field.id]
  const error = edited ? fieldError({ ...field, disabled: locked }, { ...record, [field.id]: rows }) : ''

  return (
    <div className="mv-grid-field">
      {field.label && <div id={labelId} className="mv-grid-field__label">{field.label}</div>}
      {keyed.length ? (
        <ul className="mv-roster" aria-labelledby={field.label ? labelId : undefined}>
          <li className="mv-roster__head" style={style} aria-hidden="true">
            {columns.map(column => <span key={column.id}>{column.label}</span>)}
          </li>
          {keyed.map((item, index) => {
            const row = rows[index] ?? item
            const name = field.rowLabel ? String(row[field.rowLabel] ?? '') : String(index + 1)
            return (
              <li key={field.rowKey ? String(row[field.rowKey]) : item.id} className="mv-roster__row" style={style}>
                {columns.map(column => (
                  <div key={column.id} className="mv-roster__cell">
                    <FieldRenderer compact field={locked ? { ...column, disabled: true } : column} name={`${field.id}.${index}.${column.id}`}
                      record={row} ariaLabel={column.label ? `${column.label} ${name}` : name} />
                  </div>
                ))}
              </li>
            )
          })}
        </ul>
      ) : (
        <p className="mv-body mv-light">{field.emptyText ?? t('No records')}</p>
      )}
      {error && <FormHelperText error>{error}</FormHelperText>}
      {field.hint && <p className="mv-body-s">{field.hint}</p>}
    </div>
  )
}
