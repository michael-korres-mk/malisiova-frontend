import dayjs from 'dayjs'
import { tKey } from '@/lib/i18n'
import { mondayOf, toMinutes } from '@/features/program/layout'

/** What an entry of the office calendar is: an office appointment, a council, a parent meeting or a lesson. */
export type AgendaKind = 'appointment' | 'meeting' | 'council' | 'lesson'

/** One entry of the office calendar (COM-CAL-001), whatever feed it comes from; dates and times local. */
export interface AgendaEntry {
  /** Typed id, e.g. appointment:12, meeting:4, session:812. */
  id: string
  kind: AgendaKind
  date: string
  /** Absent for whole-day entries. */
  startTime?: string
  endTime?: string
  title: string
  detail?: string
  /** Translation key of what it is, when more precise than the kind (e.g. Delivery). */
  typeName?: string
  /** Lessons, meetings and events are changed elsewhere; appointments without calendar_edit are read-only too. */
  readOnly: boolean
  /** Set for office appointments. */
  appointmentId?: number
  canceled?: boolean
  /** Problems a lesson has (no teacher, a hard conflict): drawn in red. */
  problem?: boolean
}

export const isTimed = (entry: AgendaEntry): entry is AgendaEntry & { startTime: string, endTime: string } =>
  !!entry.startTime && !!entry.endTime

/** Day order: whole-day entries first, then by start time. */
export const byStart = (a: AgendaEntry, b: AgendaEntry) =>
  (a.startTime ? toMinutes(a.startTime) : -1) - (b.startTime ? toMinutes(b.startTime) : -1) || a.title.localeCompare(b.title)

/** The 6 weeks a month view shows, Monday first (ISO dates). */
export function monthGrid(anyDay: string): string[] {
  const first = dayjs(anyDay).startOf('month')
  const start = first.subtract((first.day() + 6) % 7, 'day')
  return Array.from({ length: 42 }, (_, index) => start.add(index, 'day').format('YYYY-MM-DD'))
}

export type CalendarViewName = 'day' | 'week' | 'month'

export const KIND_NAMES: Record<AgendaKind, string> = {
  appointment: tKey('Meeting / appointment'),
  meeting: tKey('Parent meeting'),
  council: tKey('Council'),
  lesson: tKey('Lesson (read-only, from Program)'),
}

/** The first and last day a view shows for a day. */
export function viewRange(view: CalendarViewName, date: string) {
  if (view === 'day') return { from: date, to: date }
  if (view === 'week') {
    const monday = mondayOf(date)
    return { from: monday, to: dayjs(monday).add(6, 'day').format('YYYY-MM-DD') }
  }
  const grid = monthGrid(date)
  return { from: grid[0], to: grid[grid.length - 1] }
}
