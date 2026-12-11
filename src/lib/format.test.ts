import { describe, expect, it } from 'vitest'
import i18n from './i18n'
import {
  apiDateTime, formatDate, formatDateTime, formatGrade, formatLongDate, isoDate, isoDateTimeLocal, translate,
} from './format'

describe('dates', () => {
  it('formats dates and date-times the Greek way, and nothing for empty or invalid values', () => {
    expect(formatDate('2026-10-05')).toBe('05/10/2026')
    expect(formatDateTime('2026-10-05T09:07:00')).toBe('05/10/2026 09:07')
    for (const empty of [null, undefined, '', 'not a date']) {
      expect(formatDate(empty)).toBe('')
      expect(formatDateTime(empty)).toBe('')
    }
  })

  it('writes the weekday in the UI language', async () => {
    expect(formatLongDate('2026-10-05')).toBe('Δευτέρα 05/10/2026')
    await i18n.changeLanguage('en')
    expect(formatLongDate('2026-10-05')).toBe('Monday 05/10/2026')
  })

  it('produces the input and API formats in local time', () => {
    const date = new Date(2026, 0, 2, 3, 4, 5)
    expect(isoDate(date)).toBe('2026-01-02')
    expect(isoDateTimeLocal(date)).toBe('2026-01-02T03:04')
    expect(apiDateTime('2026-01-02T03:04')).toBe('2026-01-02T03:04:00')
    expect(apiDateTime('')).toBeNull()
    expect(isoDateTimeLocal(null)).toBe('')
  })
})

describe('formatGrade', () => {
  it('uses a decimal comma and a dash for "no grade"', () => {
    expect(formatGrade('17.5')).toBe('17,5')
    expect(formatGrade(20)).toBe('20')
    expect(formatGrade('16,25')).toBe('16,25')
    expect(formatGrade(null)).toBe('–')
    expect(formatGrade('')).toBe('–')
  })
})

describe('translate', () => {
  it('translates codes and leaves empty values empty', () => {
    expect(translate('WRITTEN_TEST')).toBe('Διαγώνισμα')
    expect(translate('UNKNOWN_CODE')).toBe('UNKNOWN_CODE')
    expect(translate(null)).toBe('')
  })
})
