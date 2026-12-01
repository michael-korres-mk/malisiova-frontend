import { useContext } from 'react'
import { Controller, useFormContext } from 'react-hook-form'
import FieldInput from './FieldInput'
import RowsField from './RowsField'
import { isFieldLocked } from './fields'
import { RecordChangeContext } from './useRecordForm'
import type { FieldConfig, RecordData } from './types'

interface Props {
  field: FieldConfig
  /** Path of the value in the form (default: the field's id; grid cells: "entries.3.status"). */
  name?: string
  /** The record (or grid row) the field belongs to, for per-record rules. */
  record: RecordData
  autoFocus?: boolean
  /** Inside a grid row: small, no visible label (the label becomes the accessible name). */
  compact?: boolean
  /** Accessible name in compact mode (e.g. "Grade Papadopoulos Maria"). */
  ariaLabel?: string
}

/** One field of the surrounding React Hook Form, bound through a Controller to its Material UI input. */
export default function FieldRenderer({ field, name = field.id, record, autoFocus, compact, ariaLabel }: Props) {
  const { control } = useFormContext<RecordData>()
  const changed = useContext(RecordChangeContext)

  if (field.type === 'grid') return <RowsField field={field} record={record} locked={isFieldLocked(field, record)} />

  return (
    <Controller
      name={name}
      control={control}
      render={({ field: input, fieldState }) => (
        <FieldInput field={field} value={input.value} record={record} error={fieldState.error?.message} onBlur={input.onBlur}
          autoFocus={autoFocus} compact={compact} ariaLabel={ariaLabel}
          onChange={value => {
            input.onChange(value)
            changed(name, value)
          }} />
      )}
    />
  )
}
