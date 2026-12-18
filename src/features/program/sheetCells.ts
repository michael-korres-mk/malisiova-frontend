import type { components } from '@/api/v1'

type SheetLine = components['schemas']['SheetLine']

/** A cell of a row on a day: the lessons that start at an hour, spanning their hours (doubles span two cells). */
export interface Cell { hour: number; span: number; lines: SheetLine[] }

/** The cells of a row on a day, over the hours 1..n: lessons that overlap share the cell of the first. */
export function cellsOf(lines: SheetLine[], numbers: number[]): Cell[] {
  const cells: Cell[] = []
  let index = 0
  while (index < numbers.length) {
    const hour = numbers[index]
    const starting = lines.filter(line => line.firstHour === hour)
    if (!starting.length) {
      cells.push({ hour, span: 1, lines: [] })
      index++
      continue
    }
    let last = Math.max(...starting.map(line => line.lastHour ?? hour))
    const placed = [...starting]
    // Lessons starting inside the span (a clash) join this cell rather than break the grid.
    for (const line of lines) {
      if (!placed.includes(line) && line.firstHour != null && line.firstHour > hour && line.firstHour <= last) {
        placed.push(line)
        last = Math.max(last, line.lastHour ?? line.firstHour)
      }
    }
    const span = numbers.filter(number => number >= hour && number <= last).length
    cells.push({ hour, span, lines: placed })
    index += Math.max(span, 1)
  }
  return cells
}
