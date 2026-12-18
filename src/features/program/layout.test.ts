import { describe, expect, it } from 'vitest'
import { breakBefore, dayOfWeek, gridHours, hoursOn, mondayOf, placeDay, timingOn, toMinutes, toTime, weekDays } from './layout'

describe('calendar layout', () => {
  it('converts times', () => {
    expect(toMinutes('16:45')).toBe(1005)
    expect(toTime(1005)).toBe('16:45')
  })

  it('finds the week of a day and its days, Sunday only when busy', () => {
    expect(mondayOf('2026-12-17')).toBe('2026-12-14')
    expect(mondayOf('2026-12-20')).toBe('2026-12-14')
    expect(mondayOf('2026-12-14')).toBe('2026-12-14')
    expect(weekDays('2026-12-14', () => false)).toHaveLength(6)
    expect(weekDays('2026-12-14', date => date === '2026-12-20').at(-1)).toBe('2026-12-20')
    expect(dayOfWeek('2026-12-17')).toBe('THURSDAY')
  })

  it('shows whole hours covering the day and every item', () => {
    expect(gridHours('15:15', '21:30', [])).toEqual({ from: 900, to: 1320 })
    expect(gridHours('15:15', '21:30', [{ startTime: '14:30', endTime: '22:10' }])).toEqual({ from: 840, to: 1380 })
  })

  it('puts overlapping lessons side by side', () => {
    const placed = placeDay([
      { id: 'a', startTime: '16:00', endTime: '16:45' },
      { id: 'b', startTime: '16:30', endTime: '17:15' },
      { id: 'c', startTime: '16:50', endTime: '17:30' },
      { id: 'd', startTime: '18:00', endTime: '18:45' },
    ])
    const of = (id: string) => placed.find(entry => entry.item.id === id)!
    expect([of('a').lane, of('b').lane, of('c').lane]).toEqual([0, 1, 0])
    expect([of('a').lanes, of('b').lanes, of('c').lanes]).toEqual([2, 2, 2])
    expect(of('d')).toMatchObject({ lane: 0, lanes: 1 })
  })

  it('finds the numbered hours of a day: the set of its weekday, in the version in force', () => {
    const hour = (number: number, startTime: string, endTime: string) => ({ number, startTime, endTime })
    const autumn = { validFrom: '2026-09-01', validTo: '2026-10-04', hours: [hour(1, '15:00', '15:45')] }
    const winter = { validFrom: '2026-10-05', validTo: null, hours: [hour(2, '16:05', '16:50'), hour(1, '15:15', '16:00')] }
    const afternoon = { id: 1, enabled: true, defaultDays: ['MONDAY', 'TUESDAY'], timings: [autumn, winter] }
    const morning = { id: 2, enabled: false, defaultDays: ['SATURDAY'], timings: [winter] }
    expect(timingOn(afternoon.timings, '2026-10-04')).toBe(autumn)
    expect(timingOn(afternoon.timings, '2026-10-05')).toBe(winter)
    expect(timingOn(afternoon.timings, '2026-08-31')).toBeUndefined()
    // Monday 14/12: the later version, in order.
    expect(hoursOn([afternoon, morning], '2026-12-14').map(entry => entry.number)).toEqual([1, 2])
    // Wednesday is no default day; the set for Saturday is not in force; before the first version there are none.
    expect(hoursOn([afternoon, morning], '2026-12-16')).toEqual([])
    expect(hoursOn([afternoon, morning], '2026-12-19')).toEqual([])
    expect(hoursOn([afternoon], '2026-08-31')).toEqual([])
  })

  it('works out the break before an hour', () => {
    const hours = [{ number: 1, startTime: '20:40', endTime: '21:25' }, { number: 2, startTime: '21:25', endTime: '22:15' },
      { number: 3, startTime: '22:25', endTime: '23:10' }]
    expect([0, 1, 2].map(index => breakBefore(hours, index))).toEqual([null, 0, 10])
  })
})
