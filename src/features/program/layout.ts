import dayjs from 'dayjs'

/** "16:45" → minutes since midnight. */
export const toMinutes = (time: string) => {
  const [hours, minutes] = time.split(':').map(Number)
  return hours * 60 + (minutes || 0)
}

/** Minutes since midnight → "16:45". */
export const toTime = (minutes: number) =>
  `${String(Math.floor(minutes / 60)).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}`

/** The Monday of the week a day falls in (ISO date). */
export const mondayOf = (day: string) => {
  const date = dayjs(day)
  return date.subtract((date.day() + 6) % 7, 'day').format('YYYY-MM-DD')
}

/** The ISO dates of a week from its Monday; Sunday only when something happens on it. */
export function weekDays(monday: string, busy: (date: string) => boolean): string[] {
  const days = Array.from({ length: 7 }, (_, index) => dayjs(monday).add(index, 'day').format('YYYY-MM-DD'))
  return busy(days[6]) ? days : days.slice(0, 6)
}

/** Java's DayOfWeek of an ISO date ("MONDAY"…). */
export const dayOfWeek = (date: string) =>
  ['SUNDAY', 'MONDAY', 'TUESDAY', 'WEDNESDAY', 'THURSDAY', 'FRIDAY', 'SATURDAY'][dayjs(date).day()]

/** The hours the grid shows: the center's day, widened to whole hours and to anything outside it. */
export function gridHours(dayStart: string, dayEnd: string, items: { startTime: string; endTime: string }[]) {
  const starts = [toMinutes(dayStart), ...items.map(item => toMinutes(item.startTime))]
  const ends = [toMinutes(dayEnd), ...items.map(item => toMinutes(item.endTime))]
  const from = Math.floor(Math.min(...starts) / 60) * 60
  const to = Math.ceil(Math.max(...ends) / 60) * 60
  return { from, to: Math.max(to, from + 60) }
}

export interface Placed<T> {
  item: T
  /** Lane of the item among those it overlaps, from 0. */
  lane: number
  /** Lanes in its group of overlapping items. */
  lanes: number
}

/** Side by side placing of one day's items: overlapping items share the width, each in its own lane. */
export function placeDay<T extends { startTime: string; endTime: string }>(items: T[]): Placed<T>[] {
  const sorted = [...items].sort((a, b) => toMinutes(a.startTime) - toMinutes(b.startTime) || toMinutes(b.endTime) - toMinutes(a.endTime))
  const placed: Placed<T>[] = []
  let cluster: Placed<T>[] = []
  let laneEnds: number[] = []
  let clusterEnd = -1
  const close = () => cluster.forEach(entry => { entry.lanes = laneEnds.length })
  for (const item of sorted) {
    const start = toMinutes(item.startTime)
    const end = toMinutes(item.endTime)
    if (start >= clusterEnd) {
      close()
      cluster = []
      laneEnds = []
    }
    let lane = laneEnds.findIndex(laneEnd => laneEnd <= start)
    if (lane === -1) {
      lane = laneEnds.length
      laneEnds.push(end)
    } else {
      laneEnds[lane] = end
    }
    const entry = { item, lane, lanes: 1 }
    cluster.push(entry)
    placed.push(entry)
    clusterEnd = Math.max(clusterEnd, end)
  }
  close()
  return placed
}
