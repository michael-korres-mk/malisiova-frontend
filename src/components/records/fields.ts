import { z } from 'zod'
import i18n from '@/lib/i18n'
import { boundsSchema, firstError, formatSchema, isEmpty, requiredSchema } from '@/lib/schemas'
import type { FieldConfig, RecordData } from './types'
import { tKey } from '@/lib/i18n'

/** Value at a property path ("department.schoolClass.title"). */
export function valueAt(row: RecordData | null | undefined, path: string): unknown {
  return path.split('.').reduce<unknown>((current, key) => (current == null ? undefined : (current as RecordData)[key]), row)
}

/** Fields that are part of the form right now (not hidden, and the field they depend on has a value). */
export function isFieldActive(field: FieldConfig, record: RecordData) {
  return !field.hidden && field.type !== 'hidden' && (!field.visibleWhen || !!record[field.visibleWhen])
}

/** Not editable for this record: disabled, read-only, or its per-record rule says so. */
export const isFieldLocked = (field: FieldConfig, record: RecordData) =>
  !!(field.disabled || field.readonly || field.disabledWhen?.(record))

export const stripHtml = (value: unknown) => (typeof value === 'string' ? value.replace(/<[^>]*>/g, '').trim() : value)

const check = (valid: (value: unknown) => boolean, message: () => string) => z.unknown().refine(valid, { error: message })

/** The checks of one field, in the order their messages win: required, formats, bounds, pattern, length, custom. */
function fieldChecks(field: FieldConfig, record: RecordData): z.ZodType[] {
  const checks: z.ZodType[] = []
  if (field.required) {
    checks.push(field.type === 'richtext' ? z.unknown().transform(stripHtml).pipe(requiredSchema()) : requiredSchema())
  }
  for (const rule of field.rules ?? []) checks.push(formatSchema(rule))
  if (typeof field.min === 'number' || typeof field.max === 'number') {
    checks.push(boundsSchema(typeof field.min === 'number' ? field.min : undefined, typeof field.max === 'number' ? field.max : undefined))
  }
  if (field.pattern) {
    const pattern = field.pattern
    checks.push(check(value => isEmpty(value) || pattern.test(String(value)), () => i18n.t(field.patternMessage ?? tKey('Invalid value'))))
  }
  if (field.maxLength != null) {
    const max = field.maxLength
    checks.push(check(value => typeof value !== 'string' || value.length <= max, () => i18n.t('Too long', { max })))
  }
  if (field.validate && field.type !== 'grid') {
    const validate = field.validate
    checks.push(z.unknown().superRefine((value, context) => {
      const message = validate(value, record)
      if (message) context.addIssue({ code: 'custom', message })
    }))
  }
  return checks
}

/**
 * The Zod schema of one field's value within its record. Hidden, inactive and locked fields always pass. A grid
 * checks every cell against its own row (issues at `[row, column]`) and reports its first problem on itself.
 */
export function fieldSchema(field: FieldConfig, record: RecordData): z.ZodType {
  if (!isFieldActive(field, record) || isFieldLocked(field, record)) return z.unknown()
  const checks = fieldChecks(field, record)
  return z.unknown().superRefine((value, context) => {
    for (const schema of checks) {
      const message = firstError(schema, value)
      if (message) {
        context.addIssue({ code: 'custom', message })
        return
      }
    }
    if (field.type !== 'grid') return
    // A grid's value is always a list of rows (empty until its record has loaded).
    const rows: RecordData[] = Array.isArray(value) ? value : []
    let first = ''
    rows.forEach((row, index) => {
      for (const column of field.columns ?? []) {
        const message = firstError(fieldSchema(column, row), row[column.id])
        if (message) {
          context.addIssue({ code: 'custom', message, path: [index, column.id] })
          first ||= message
        }
      }
    })
    const message = first || field.validate?.(rows, record)
    if (message) context.addIssue({ code: 'custom', message })
  })
}

/**
 * The schema of a whole record: each field's schema applied to its value (issues under the field's id, a missing
 * value checked like an empty one); values of other properties pass through unchanged.
 */
export const recordSchema = (fields: FieldConfig[], record: RecordData) =>
  z.looseObject({}).superRefine((values, context) => {
    for (const field of fields) {
      const result = fieldSchema(field, record).safeParse(values[field.id])
      result.error?.issues.forEach(issue => context.addIssue({ code: 'custom', message: issue.message, path: [field.id, ...issue.path] }))
    }
  })

/** First validation message of a field, or '' when valid. */
export const fieldError = (field: FieldConfig, record: RecordData) => firstError(fieldSchema(field, record), record[field.id])
