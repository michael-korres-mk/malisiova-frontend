import { describe, expect, it } from 'vitest'
import { fieldError, fieldSchema, isFieldActive, isFieldLocked, recordSchema, stripHtml, valueAt } from './fields'
import type { FieldConfig } from './types'

describe('valueAt', () => {
  it('reads nested properties and stops at missing ones', () => {
    const row = { department: { schoolClass: { title: 'Α΄ Λυκείου' } }, empty: null }
    expect(valueAt(row, 'department.schoolClass.title')).toBe('Α΄ Λυκείου')
    expect(valueAt(row, 'empty.title')).toBeUndefined()
    expect(valueAt(null, 'any')).toBeUndefined()
  })
})

describe('isFieldActive / isFieldLocked', () => {
  it('hides hidden fields and fields whose condition field is empty', () => {
    expect(isFieldActive({ id: 'a', type: 'text' }, {})).toBe(true)
    expect(isFieldActive({ id: 'a', type: 'text', hidden: true }, {})).toBe(false)
    expect(isFieldActive({ id: 'a', type: 'hidden' }, {})).toBe(false)
    expect(isFieldActive({ id: 'lesson', type: 'select', visibleWhen: 'department' }, {})).toBe(false)
    expect(isFieldActive({ id: 'lesson', type: 'select', visibleWhen: 'department' }, { department: 3 })).toBe(true)
  })

  it('locks disabled and read-only fields, and fields locked for this record', () => {
    const justified: FieldConfig = { id: 'justified', type: 'checkbox', disabledWhen: row => row.status === 'PRESENT' }
    expect(isFieldLocked(justified, { status: 'PRESENT' })).toBe(true)
    expect(isFieldLocked(justified, { status: 'ABSENT' })).toBe(false)
    expect(isFieldLocked({ id: 'a', type: 'text', readonly: true }, {})).toBe(true)
  })
})

describe('field schemas (Zod)', () => {
  it('requires values, rich text without its markup', () => {
    expect(fieldError({ id: 'title', type: 'text', required: true }, { title: '' })).not.toBe('')
    expect(fieldError({ id: 'body', type: 'richtext', required: true }, { body: '<p> </p>' })).not.toBe('')
    expect(fieldError({ id: 'body', type: 'richtext', required: true }, { body: '<p>Κείμενο</p>' })).toBe('')
  })

  it('applies rules, patterns, length limits and custom checks in turn', () => {
    expect(fieldError({ id: 'afm', type: 'text', rules: ['greekVat'] }, { afm: '123456789' })).toBe('Ο ΑΦΜ δεν είναι έγκυρος.')
    const grade: FieldConfig = { id: 'grade', type: 'text', pattern: /^\d+$/, patternMessage: 'Grades go from 0 to 20' }
    expect(fieldError(grade, { grade: 'x' })).toContain('0 έως 20')
    expect(fieldError(grade, { grade: '  ' })).toBe('') // blank is left to "required"
    expect(fieldError({ id: 'note', type: 'text', maxLength: 3 }, { note: 'abcd' })).toBe('Έως 3 χαρακτήρες.')
    expect(fieldError({ id: 'n', type: 'number', validate: value => (Number(value) > 1 ? 'too big' : '') }, { n: 2 })).toBe('too big')
    expect(fieldError({ id: 'n', type: 'number', min: 1, max: 20 }, { n: 21 })).toContain('μεγαλύτερη από 20')
    expect(fieldError({ id: 'n', type: 'number', min: 1, max: 20 }, { n: 0 })).toContain('μικρότερη από 1')
    expect(fieldError({ id: 'd', type: 'date', min: '2026-01-01' }, { d: '2025-01-01' })).toBe('') // date bounds belong to the input
  })

  it('skips fields that are not part of the form or not editable', () => {
    expect(fieldError({ id: 'a', type: 'text', required: true, hidden: true }, {})).toBe('')
    expect(fieldError({ id: 'a', type: 'text', required: true, disabled: true }, {})).toBe('')
    expect(fieldError({ id: 'a', type: 'text', required: true, disabledWhen: () => true }, {})).toBe('')
  })

  it('validates every cell of a grid against its own row', () => {
    const grid: FieldConfig = {
      id: 'rows', type: 'grid',
      columns: [
        { id: 'name', type: 'text', readonly: true, required: true },
        { id: 'grade', type: 'text', pattern: /^\d+$/, patternMessage: 'Invalid value' },
        { id: 'reason', type: 'text', required: true, disabledWhen: row => !row.absent },
      ],
    }
    expect(fieldError(grid, { rows: [{ grade: '12' }, { grade: '' }] })).toBe('')
    expect(fieldError(grid, { rows: [{ grade: '12' }, { grade: 'x' }] })).toBe('Η τιμή δεν είναι έγκυρη.')
    // Each invalid cell is reported at its own path, for its input.
    const result = fieldSchema(grid, {}).safeParse([{ grade: 'x' }, { grade: '1' }, { grade: 'y' }])
    expect(result.error?.issues.map(issue => issue.path)).toEqual([[0, 'grade'], [2, 'grade'], []])
    expect(fieldError(grid, { rows: [{ absent: true }] })).toBe('Συμπληρώστε το πεδίο.')
    expect(fieldError(grid, { rows: 'not rows' })).toBe('')
  })
})

describe('recordSchema', () => {
  it('reports each invalid field once, under its id, and lets other properties through', () => {
    const fields: FieldConfig[] = [
      { id: 'title', type: 'text', required: true },
      { id: 'email', type: 'email', rules: ['email'] },
      { id: 'ok', type: 'text' },
    ]
    const invalid = recordSchema(fields, { email: 'nope' }).safeParse({ email: 'nope' })
    expect(invalid.error?.issues.map(issue => issue.path.join('.'))).toEqual(['title', 'email'])
    const valid = recordSchema(fields, { title: 'x', email: 'a@b.gr', id: 3 }).safeParse({ title: 'x', email: 'a@b.gr', id: 3 })
    expect(valid.data).toEqual({ title: 'x', email: 'a@b.gr', id: 3 })
  })
})

describe('stripHtml', () => {
  it('drops tags and surrounding space, leaving other values alone', () => {
    expect(stripHtml('<p><strong> Γεια </strong></p>')).toBe('Γεια')
    expect(stripHtml(5)).toBe(5)
  })
})
