import i18n from '@/lib/i18n'
import { checkRule } from '@/lib/validation'
import type { Entity, FieldConfig } from './types'

/** Value at a property path ("department.schoolClass.title"). */
export function valueAt(row: Entity | null | undefined, path: string): unknown {
  return path.split('.').reduce<unknown>((current, key) => (current == null ? undefined : (current as Entity)[key]), row)
}

/** Fields that are part of the form right now (not hidden, dependency met). */
export function isFieldActive(field: FieldConfig, entity: Entity) {
  return !field.hidden && field.type !== 'hidden' && (!field.dependency || !!entity[field.dependency])
}

/** Not editable for this record: disabled, read-only, or its per-record rule says so. */
export const isFieldLocked = (field: FieldConfig, entity: Entity) =>
  !!(field.disabled || field.readonly || field.disabledWhen?.(entity))

export const stripHtml = (value: unknown) => (typeof value === 'string' ? value.replace(/<[^>]*>/g, '').trim() : value)

const isBlank = (value: unknown) => value == null || (typeof value === 'string' && !value.trim())

/** First validation error of a field, or '' when valid. Locked fields are not validated. */
export function fieldError(field: FieldConfig, entity: Entity): string {
  if (!isFieldActive(field, entity) || isFieldLocked(field, entity)) return ''
  const value = entity[field.id]
  if (field.required) {
    const message = checkRule('required', field.type === 'richtext' ? stripHtml(value) : value)
    if (message) return message
  }
  for (const rule of field.rules ?? []) {
    const message = checkRule(rule, value, { minvalue: field.minvalue, maxvalue: field.maxvalue })
    if (message) return message
  }
  if (field.pattern && !isBlank(value) && !field.pattern.test(String(value))) {
    return i18n.t(field.patternMessage ?? 'Invalid value')
  }
  if (field.maxLength != null && typeof value === 'string' && value.length > field.maxLength) {
    return i18n.t('Too long', { max: field.maxLength })
  }
  if (field.type === 'grid') {
    // A grid's value is always a list of rows (empty until its record has loaded).
    const rows = Array.isArray(value) ? value : []
    return gridError(field, rows) || (field.validate?.(rows, entity) ?? '')
  }
  return field.validate?.(value, entity) ?? ''
}

/** First error among the cells of a grid (each column validated against its own row). */
export function gridError(field: FieldConfig, rows: Entity[]): string {
  for (const row of rows) {
    for (const column of field.columns ?? []) {
      const message = fieldError(column, row)
      if (message) return message
    }
  }
  return ''
}

export function formErrors(fields: FieldConfig[], entity: Entity): Record<string, string> {
  const errors: Record<string, string> = {}
  for (const field of fields) {
    const message = fieldError(field, entity)
    if (message) errors[field.id] = message
  }
  return errors
}
