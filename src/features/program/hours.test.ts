import { describe, expect, it } from 'vitest'
import i18n from '@/lib/i18n'
import { hourLabel, hourRange, hourTimes, ordinal } from './hours'

describe('numbered hour labels', () => {
  it('names one hour, a range, and nothing at free times', () => {
    expect(ordinal(3)).toBe('3η')
    expect(hourRange({ firstHour: 3, lastHour: 4 })).toBe('3η–4η')
    expect(hourRange({ firstHour: 3, lastHour: 3 })).toBe('3η')
    expect(hourRange({ firstHour: 3, lastHour: null })).toBe('3η')
    expect(hourRange({ firstHour: null, lastHour: null })).toBe('')
    expect(hourLabel({ firstHour: 3, lastHour: 4 })).toBe('3η–4η ώρα')
    expect(hourLabel({ firstHour: 3 })).toBe('3η ώρα')
    expect(hourLabel({ firstHour: null })).toBe('')
  })

  it('adds the times, or gives the times alone at free times', () => {
    expect(hourTimes({ firstHour: 5, lastHour: 6, startTime: '18:50', endTime: '20:30' })).toBe('5η–6η (18:50–20:30)')
    expect(hourTimes({ firstHour: null, lastHour: null, startTime: '10:00', endTime: '11:30' })).toBe('10:00–11:30')
  })

  it('writes the hours in English as plain numbers', async () => {
    await i18n.changeLanguage('en')
    expect(ordinal(3)).toBe('3')
    expect(hourLabel({ firstHour: 3, lastHour: 4 })).toBe('hour 3–4')
    expect(hourLabel({ firstHour: 3 })).toBe('hour 3')
    expect(hourTimes({ firstHour: 5, lastHour: 6, startTime: '18:50', endTime: '20:30' })).toBe('hour 5–6 (18:50–20:30)')
  })
})
