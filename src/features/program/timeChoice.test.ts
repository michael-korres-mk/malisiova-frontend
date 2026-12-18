import { describe, expect, it } from 'vitest'
import { choiceChanged, choiceOfTime, choiceTimes, hoursOf, initialChoice, onDay, timeFields } from './timeChoice'
import { hourStartAt, nearestHourStart } from './layout'

const hours = [{ number: 1, startTime: '15:15', endTime: '16:00' }, { number: 2, startTime: '16:05', endTime: '16:50' },
  { number: 3, startTime: '17:00', endTime: '17:45' }, { number: 4, startTime: '17:55', endTime: '18:40' }]
const afternoon = { id: 2, enabled: true, defaultDays: ['MONDAY', 'FRIDAY'], timings: [
  { validFrom: '2026-09-01', validTo: '2026-10-04', hours: [{ number: 1, startTime: '15:00', endTime: '15:45' }, { number: 2, startTime: '15:50', endTime: '16:35' }] },
  { validFrom: '2026-10-05', validTo: null, hours: [...hours].reverse() }] }
const morning = { id: 3, enabled: true, defaultDays: [], timings: [{ validFrom: '2026-09-01', validTo: null, hours: hours.slice(0, 1) }] }
const sets = [afternoon, morning]

describe('lesson times by numbered hours (SCH-TT-002)', () => {
  it('finds the hours of a weekday as of a date, in order; none on a free-time day', () => {
    expect(hoursOf(sets, 'MONDAY', '2026-12-14')).toEqual({ hourSetId: 2, hours })
    expect(hoursOf(sets, 'MONDAY', '2026-09-07').hours).toHaveLength(2)
    expect(hoursOf(sets, 'MONDAY', '2026-08-01').hours).toHaveLength(2)
    expect(hoursOf(sets, 'SATURDAY', '2026-12-19')).toEqual({ hourSetId: null, hours: [] })
    expect(hoursOf(sets, 'SATURDAY', '2026-12-19', 3).hours).toHaveLength(1)
  })

  it('starts on hours unless one-to-one: the hour that holds the time, a double, or the exact run of the times', () => {
    const day = hoursOf(sets, 'MONDAY', '2026-12-14')
    expect(initialChoice(day, false, '16:20')).toMatchObject({ byHours: true, firstHour: '2', lastHour: '3' })
    expect(initialChoice(day, false, '17:55')).toMatchObject({ firstHour: '4', lastHour: '4' })
    expect(initialChoice(day, false, '17:00', '18:40', 1)).toMatchObject({ firstHour: '3', lastHour: '4' })
    expect(initialChoice(day, true, '16:20')).toMatchObject({ byHours: false, startTime: '16:20' })
    expect(initialChoice({ hourSetId: null, hours: [] }, false, '10:00')).toMatchObject({ byHours: false })
  })

  it('sends hours or times, never both, and knows when it moved', () => {
    const day = hoursOf(sets, 'MONDAY', '2026-12-14')
    const byHours = choiceOfTime({ startTime: '17:00', endTime: '18:40', hourSetId: 2, firstHour: 3, lastHour: 4 })
    expect(timeFields(byHours)).toEqual({ hourSetId: 2, firstHour: 3, lastHour: 4 })
    expect(timeFields({ ...byHours, hourSetId: null })).toEqual({ firstHour: 3, lastHour: 4 })
    expect(choiceTimes(byHours, day)).toEqual({ startTime: '17:00', endTime: '18:40' })
    const free = choiceOfTime({ startTime: '10:00', endTime: '' })
    expect(timeFields(free)).toEqual({ startTime: '10:00', endTime: undefined })
    expect(choiceChanged(byHours, { startTime: '17:00', endTime: '18:40', firstHour: 3, lastHour: 4 })).toBe(false)
    expect(choiceChanged({ ...byHours, lastHour: '3' }, { startTime: '17:00', endTime: '18:40', firstHour: 3, lastHour: 4 })).toBe(true)
    expect(choiceChanged(free, { startTime: '10:00', endTime: '', firstHour: null })).toBe(false)
  })

  it('snaps a click to the hour it falls in and a drop to the nearest hour start', () => {
    expect(hourStartAt(hours, 16 * 60 + 30)).toBe('16:05')
    expect(hourStartAt(hours, 16 * 60 + 52)).toBe('17:00')
    expect(hourStartAt(hours, 14 * 60)).toBe('15:15')
    expect(nearestHourStart(hours, 16 * 60 + 40)).toBe('17:00')
    expect(nearestHourStart([], 900)).toBeUndefined()
  })
})

describe('a choice on another day', () => {
  const byHours = { byHours: true, hourSetId: null, firstHour: '3', lastHour: '4', startTime: '17:00', endTime: '18:40' }

  it('is sent as its free times on a day without hours', () => {
    expect(timeFields(onDay(byHours, { hourSetId: null, hours: [] }))).toEqual({ startTime: '17:00', endTime: '18:40' })
    expect(onDay(byHours, { hourSetId: 1, hours })).toBe(byHours)
  })

  it('names no set when picked from the day, and counts another set as a change', () => {
    expect(initialChoice({ hourSetId: 1, hours }, false, '15:15').hourSetId).toBeUndefined()
    const now = { startTime: '17:00', endTime: '18:40', hourSetId: 1, firstHour: 3, lastHour: 4 }
    expect(choiceChanged({ ...byHours, hourSetId: 2 }, now)).toBe(true)
    expect(choiceChanged(byHours, now)).toBe(false)
  })
})
