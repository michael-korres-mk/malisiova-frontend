import { describe, expect, it } from 'vitest'
import { justifiable, markAllPresent, recordedCount, sheetPayload, sheetToForm, statusStyle, type SheetEntry } from './status'

const entry = (studentId: number, status: SheetEntry['status'], extra: Partial<SheetEntry> = {}): SheetEntry =>
  ({ studentId, studentName: `Μαθητής ${studentId}`, status, justified: false, note: '', ...extra })

describe('attendance rules', () => {
  it('only lateness and absences can be justified', () => {
    expect(justifiable('LATE')).toBe(true)
    expect(justifiable('ABSENT')).toBe(true)
    expect(justifiable('PRESENT')).toBe(false)
    expect(justifiable(null)).toBe(false)
  })

  it('"mark all present" fills in the rest and keeps choices already made', () => {
    const entries = [entry(1, null), entry(2, 'ABSENT', { justified: true }), entry(3, 'LATE')]
    expect(markAllPresent(entries).map(e => e.status)).toEqual(['PRESENT', 'ABSENT', 'LATE'])
    expect(markAllPresent(entries)[1].justified).toBe(true)
    expect(markAllPresent(undefined)).toEqual([])
  })

  it('counts the students recorded so far', () => {
    expect(recordedCount([entry(1, null), entry(2, 'PRESENT'), entry(3, 'ABSENT')])).toBe(2)
    expect(recordedCount()).toBe(0)
  })

  it('pairs every status with a color and an icon, and has a neutral fallback', () => {
    expect(statusStyle('ABSENT').css).toBe('mv-status--absent')
    expect(statusStyle('ABSENT').choice).toBe('mv-choice--absent')
    expect(statusStyle('UNKNOWN').css).toBe('mv-status--neutral')
  })
})

describe('sheet ↔ form', () => {
  const key = { department: 5, date: '2026-10-15', session: 40 }

  it('keeps the group, day and lesson asked for, whether it was held, and normalizes each entry', () => {
    const form = sheetToForm(key, { held: null, entries: [{ studentId: 1, studentName: 'Άννα', status: 'LATE', justified: true, note: null }, { studentId: 2 }] })
    expect(form).toEqual({
      ...key,
      held: true,
      entries: [
        { studentId: 1, studentName: 'Άννα', status: 'LATE', justified: true, note: '' },
        { studentId: 2, studentName: '', status: null, justified: false, note: '' },
      ],
    })
    expect(sheetToForm(key, {}).entries).toEqual([])
    expect(sheetToForm(key, { held: false }).held).toBe(false)
  })

  it('sends recorded students only; "justified" only where it applies', () => {
    const form = { ...key, entries: [entry(1, 'PRESENT', { justified: true }), entry(2, null), entry(3, 'ABSENT', { justified: true, note: 'Ιατρός' })] }
    expect(sheetPayload(form)).toEqual({
      held: true,
      entries: [
        { studentId: 1, status: 'PRESENT', justified: false, note: '' },
        { studentId: 3, status: 'ABSENT', justified: true, note: 'Ιατρός' },
      ],
    })
  })

  it('sends no students for a lesson that was not held', () => {
    expect(sheetPayload({ ...key, held: false, entries: [entry(1, 'PRESENT')] })).toEqual({ held: false, entries: [] })
  })
})
