import type { ReactNode } from 'react'
import type { FormatRule } from '@/lib/schemas'
import type { LinkTarget } from '@/lib/links'

export type { LinkTarget }

/**
 * Metadata of the record screens. A feature describes its form (groups of fields) and its list (columns, filters,
 * actions) as data; ResourceList and RecordForm render, validate, load and save from it.
 */

/** One record of an API resource: a list row, or the values of a form. */
export type RecordData = Record<string, any> // eslint-disable-line @typescript-eslint/no-explicit-any

export type OptionId = string | number | boolean

export interface Option {
  id: OptionId
  title: string
  /** 'choice' fields: icon shown before the title, and a class for the button while it is selected. */
  icon?: ReactNode
  selectedClassName?: string
  [key: string]: unknown
}

export type FieldType =
  | 'text' | 'email' | 'number' | 'textarea' | 'richtext'
  | 'select' | 'radio' | 'choice' | 'checkbox' | 'switch'
  | 'date' | 'datetime-local' | 'time'
  | 'grid' | 'file'
  | 'hidden'

export interface FieldConfig {
  id: string
  type: FieldType
  label?: string
  required?: boolean
  /** Shown but not editable (greyed out). */
  disabled?: boolean
  /** Per record (or grid row): not editable while this returns true. */
  disabledWhen?: (record: RecordData) => boolean
  /** Shown as plain text-like, not editable. */
  readonly?: boolean
  hidden?: boolean
  /** Only shown (and validated) while this other field has a value. */
  visibleWhen?: string
  /** List filters: cleared when this other filter changes (e.g. the group of a school year). */
  resetWith?: string
  /** select / radio / choice */
  options?: Option[]
  multiple?: boolean
  /** The value is the option object(s) ({ id, title, … }) instead of the id(s). */
  object?: boolean
  /** select: picks the only option by itself (e.g. a teacher with a single class). */
  autoSelect?: boolean
  /** select: the (disabled) entry shown when there are no options; grid: the text shown when there are no rows. */
  emptyText?: string
  clearable?: boolean
  /** Width on medium screens and up, in twelfths (default: full width). */
  colSize?: number
  /** Format checks (e-mail, phone, URL, IBAN, Greek VAT number). */
  rules?: FormatRule[]
  /** Text must match (an empty value is left to `required`). */
  pattern?: RegExp
  /** Message when `pattern` does not match (translation key). */
  patternMessage?: string
  /** Any other check: an error message, or '' when valid. */
  validate?: (value: unknown, record: RecordData) => string
  /** number: the allowed range (validated); date / datetime-local: bounds in the input's own format (offered by the input). */
  min?: number | string
  max?: number | string
  rows?: number
  /** text / textarea: maximum length; with `counter`, the length is shown under the field. */
  maxLength?: number
  counter?: boolean
  inputMode?: 'text' | 'decimal' | 'numeric'
  /** Label next to a checkbox / switch. */
  optionLabel?: string
  hint?: string
  placeholder?: string
  /** grid: the columns, each one a field of the row. */
  columns?: FieldConfig[]
  /** grid: the column whose value names a row (for the accessible names of its inputs). */
  rowLabel?: string
  /** grid: the row's identity. */
  rowKey?: string
  /** grid: CSS track width of this column (e.g. "160px", "minmax(160px, 1fr)", "auto"). */
  width?: string
  /** file: accepted types and the size limit; `multiple` keeps a list of files. */
  accept?: string
  maxBytes?: number
  /** file: test id of the (hidden) file input. */
  testId?: string
}

export interface GroupAction {
  title: string
  icon?: ReactNode
  /** Returns the updated record (e.g. every row marked present). */
  onClick: (record: RecordData) => RecordData
  disabled?: (record: RecordData) => boolean
}

export interface GroupConfig {
  title?: string
  /** Short text under the title (e.g. what to choose first). */
  description?: string
  hidden?: boolean
  fields: FieldConfig[]
  /** Toolbar of the group: a status line and actions that change the record. */
  summary?: (record: RecordData) => ReactNode
  actions?: GroupAction[]
}

export type ColumnFormat = 'date' | 'datetime' | 'longdate' | 'translate' | 'boolean' | 'yesno' | 'html'

export interface ColumnConfig {
  /** Property path, e.g. "department.schoolClass.title". */
  key: string
  title: string
  format?: ColumnFormat | ((value: unknown, row: RecordData) => ReactNode)
  sortable?: boolean
  align?: 'left' | 'center' | 'right'
}

export interface RowAction {
  title: string
  icon?: ReactNode
  color?: 'primary' | 'success' | 'error' | 'warning' | 'info' | 'secondary'
  variant?: 'contained' | 'outlined' | 'text'
  /** Only rendered when this returns true. */
  show?: (row: RecordData) => boolean
  disabled?: (row: RecordData) => boolean
  link?: (row: RecordData) => LinkTarget
  onClick?: (row: RecordData) => void | Promise<void>
}

/** A key figure above a list (e.g. an average or a total). */
export interface KeyFigure {
  value: ReactNode
  label: string
}
