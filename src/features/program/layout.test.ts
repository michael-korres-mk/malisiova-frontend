import { describe, expect, it } from 'vitest'
import { dayOfWeek, gridHours, mondayOf, placeDay, toMinutes, toTime, weekDays } from './layout'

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
})
