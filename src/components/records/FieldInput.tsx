import { useEffect, useEffectEvent } from 'react'
import { useTranslation } from 'react-i18next'
import TextField from '@mui/material/TextField'
import MenuItem from '@mui/material/MenuItem'
import Chip from '@mui/material/Chip'
import Box from '@mui/material/Box'
import Checkbox from '@mui/material/Checkbox'
import FormControl from '@mui/material/FormControl'
import FormControlLabel from '@mui/material/FormControlLabel'
import FormHelperText from '@mui/material/FormHelperText'
import FormLabel from '@mui/material/FormLabel'
import Radio from '@mui/material/Radio'
import RadioGroup from '@mui/material/RadioGroup'
import Switch from '@mui/material/Switch'
import ToggleButton from '@mui/material/ToggleButton'
import ToggleButtonGroup from '@mui/material/ToggleButtonGroup'
import RichTextEditor from './RichTextEditor'
import FileField from './FileField'
import RichText from '@/components/common/RichText'
import { isFieldLocked } from './fields'
import type { FieldConfig, Option, OptionId, RecordData } from './types'

export interface FieldInputProps {
  field: FieldConfig
  value: unknown
  onChange: (value: unknown) => void
  /** The record (or grid row) the value belongs to, for per-record rules such as `disabledWhen`. */
  record?: RecordData
  error?: string
  onBlur?: () => void
  autoFocus?: boolean
  /** Inside a grid row: small, no visible label (the label becomes the accessible name). */
  compact?: boolean
  /** Accessible name in compact mode (e.g. "Grade Papadopoulos Maria"). */
  ariaLabel?: string
}

// Option ids are kept as strings in the DOM (MUI menu values) and mapped back to the option.
const key = (id: OptionId) => String(id)

/**
 * The Material UI input of one field, chosen by its type: a controlled component (value in, value out), bound to a
 * form by FieldRenderer and used on its own for list filters. Grids are rendered by RowsField.
 */
export default function FieldInput({ field, value, onChange: set, record = {}, error, onBlur, autoFocus, compact, ariaLabel }: FieldInputProps) {
  const disabled = !!(field.disabled || field.disabledWhen?.(record))
  const locked = isFieldLocked(field, record)
  const helperText = compact ? undefined : error || field.hint || counterText(field, value)
  const common = {
    id: compact ? undefined : `field-${field.id}`,
    label: compact ? undefined : field.label,
    required: field.required && !locked,
    disabled,
    error: !!error,
    helperText,
    onBlur,
    autoFocus,
    fullWidth: true,
    size: compact ? 'small' as const : undefined,
    variant: 'outlined' as const,
  }
  const htmlInput = { maxLength: field.maxLength, inputMode: field.inputMode, 'aria-label': compact ? ariaLabel : undefined }

  // Read-only text in a grid row reads as text, not as a grayed-out input.
  if (compact && locked && ['text', 'email', 'number', 'textarea', 'date', 'datetime-local', 'time'].includes(field.type)) {
    return <span className={field.readonly ? 'mv-roster__name' : undefined}>{value == null || value === '' ? '–' : String(value)}</span>
  }

  switch (field.type) {
    case 'hidden':
      return null

    case 'text':
    case 'email':
    case 'number':
      return (
        <TextField {...common} type={field.type} value={value ?? ''} placeholder={field.placeholder}
          slotProps={{ input: { readOnly: field.readonly }, htmlInput }}
          onChange={event => set(field.type === 'number' && event.target.value !== '' ? Number(event.target.value) : event.target.value)} />
      )

    case 'textarea':
      return (
        <TextField {...common} multiline minRows={field.rows ?? 2} value={value ?? ''} placeholder={field.placeholder}
          slotProps={{ input: { readOnly: field.readonly }, htmlInput }} onChange={event => set(event.target.value)} />
      )

    case 'date':
    case 'datetime-local':
    case 'time':
      return (
        <TextField {...common} type={field.type} value={toInputValue(field.type, value)}
          slotProps={{ inputLabel: { shrink: true }, input: { readOnly: field.readonly }, htmlInput: { ...htmlInput, min: field.min, max: field.max } }}
          onChange={event => set(event.target.value || null)} />
      )

    case 'select':
      return <SelectField field={field} value={value} set={set} common={common} locked={locked} ariaLabel={compact ? ariaLabel : undefined} />

    case 'radio':
      return (
        <FormControl error={!!error} disabled={disabled} required={field.required}>
          {field.label && <FormLabel id={`field-${field.id}-label`}>{field.label}</FormLabel>}
          <RadioGroup aria-labelledby={`field-${field.id}-label`} value={value == null ? '' : key(value as OptionId)}
            onChange={event => set(field.options?.find(option => key(option.id) === event.target.value)?.id ?? null)}>
            {(field.options ?? []).map(option => (
              <FormControlLabel key={key(option.id)} value={key(option.id)} control={<Radio />} label={option.title} />
            ))}
          </RadioGroup>
          {helperText && <FormHelperText>{helperText}</FormHelperText>}
        </FormControl>
      )

    case 'choice':
      return (
        <FormControl error={!!error} disabled={locked}>
          {!compact && field.label && <FormLabel id={`field-${field.id}-label`}>{field.label}</FormLabel>}
          <ToggleButtonGroup exclusive size="small" disabled={locked} value={value == null ? null : key(value as OptionId)}
            aria-label={compact ? ariaLabel : undefined} aria-labelledby={compact ? undefined : `field-${field.id}-label`}
            // Choosing the active option again clears it.
            onChange={(_, next: string | null) => set(field.options?.find(option => key(option.id) === next)?.id ?? null)}>
            {(field.options ?? []).map(option => (
              <ToggleButton key={key(option.id)} value={key(option.id)}
                className={value != null && key(value as OptionId) === key(option.id) ? option.selectedClassName : undefined}>
                {option.icon}{option.title}
              </ToggleButton>
            ))}
          </ToggleButtonGroup>
          {helperText && <FormHelperText>{helperText}</FormHelperText>}
        </FormControl>
      )

    case 'checkbox':
    case 'switch': {
      const Control = field.type === 'switch' ? Switch : Checkbox
      return (
        <FormControl error={!!error}>
          <FormControlLabel
            control={<Control checked={!!value} disabled={locked} onChange={event => set(event.target.checked)} />}
            label={field.optionLabel ?? field.label ?? ''}
          />
          {helperText && <FormHelperText>{helperText}</FormHelperText>}
        </FormControl>
      )
    }

    case 'richtext':
      return locked ? (
        <div>
          {field.label && <div className="mv-rich-editor__label">{field.label}</div>}
          <RichText html={value as string} className="mv-rich-text--readonly" />
        </div>
      ) : (
        <RichTextEditor value={(value as string) ?? ''} onChange={set} label={field.required ? `${field.label} *` : field.label} error={error} />
      )

    case 'grid':
      return null

    case 'file':
      return <FileField field={field} value={value} onChange={set} locked={locked} error={error} />
  }
}

function counterText(field: FieldConfig, value: unknown) {
  if (!field.counter || field.maxLength == null) return undefined
  return `${typeof value === 'string' ? value.length : 0} / ${field.maxLength}`
}

function toInputValue(type: string, value: unknown) {
  if (value == null || value === '') return ''
  const text = String(value)
  if (type === 'date') return text.slice(0, 10)
  if (type === 'datetime-local') return text.slice(0, 16)
  return text
}

interface SelectProps {
  field: FieldConfig
  value: unknown
  set: (value: unknown) => void
  common: Record<string, unknown>
  locked: boolean
  ariaLabel?: string
}

function SelectField({ field, value, set, common, locked, ariaLabel }: SelectProps) {
  const { t } = useTranslation()
  const options: Option[] = field.options ?? []
  const toKey = (item: unknown) => (item != null && typeof item === 'object' ? key((item as Option).id) : item == null ? '' : key(item as OptionId))
  const selectedKeys = field.multiple ? (Array.isArray(value) ? value.map(toKey) : []) : toKey(value)
  const byKey = (k: string) => options.find(option => key(option.id) === k)
  const toValue = (option: Option) => (field.object ? { id: option.id, title: option.title } : option.id)

  const change = (raw: string | string[]) => {
    if (field.multiple) {
      const keys = typeof raw === 'string' ? raw.split(',') : raw
      const picked = keys.map(byKey).filter((option): option is Option => !!option)
      set(picked.map(toValue))
    } else {
      const option = byKey(raw as string)
      set(option ? toValue(option) : null)
    }
  }

  // The only option is chosen by itself (once options have loaded and nothing is chosen yet).
  const single = field.autoSelect && !field.multiple && !locked && options.length === 1 && (value == null || value === '') ? options[0] : null
  // Keyed on the option's id: options and `set` may be new on every render, and the chosen value may reach `value`
  // a little later (e.g. through the URL), which must not choose it again and again meanwhile.
  const chooseSingle = useEffectEvent(() => {
    if (single) set(field.object ? { id: single.id, title: single.title } : single.id)
  })
  const singleKey = single ? key(single.id) : null
  useEffect(() => {
    if (singleKey != null) chooseSingle()
  }, [singleKey])

  const titleOf = (k: string) => {
    const option = byKey(k)
    if (option) return option.title
    // A saved value whose option is not (yet) loaded: show its own title.
    const saved = Array.isArray(value) ? value.find(item => toKey(item) === k) : value
    return (saved as Option | undefined)?.title ?? k
  }

  return (
    <TextField
      {...common}
      select
      value={selectedKeys}
      onChange={event => change(event.target.value as unknown as string | string[])}
      slotProps={{
        input: { readOnly: field.readonly },
        select: {
          SelectDisplayProps: ariaLabel ? { 'aria-label': ariaLabel } : undefined,
          multiple: field.multiple,
          displayEmpty: false,
          renderValue: field.multiple
            ? (selected: unknown) => (
                <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 0.5 }}>
                  {(selected as string[]).map(k => <Chip key={k} size="small" label={titleOf(k)} />)}
                </Box>
              )
            : (selected: unknown) => titleOf(selected as string),
        },
      }}
    >
      {options.length === 0 && (
        <MenuItem disabled value="__none">{field.emptyText ?? t('Select')}</MenuItem>
      )}
      {field.clearable !== false && !field.multiple && !field.required && options.length > 0 && (
        <MenuItem value=""><em>—</em></MenuItem>
      )}
      {options.map(option => (
        <MenuItem key={key(option.id)} value={key(option.id)}>{option.title}</MenuItem>
      ))}
    </TextField>
  )
}
