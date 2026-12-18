import type { AxiosError } from 'axios'
import { useSession } from '@/lib/session'
import { RIGHTS } from '@/lib/rights'
import { holdsAny } from '@/lib/access'
import { useCalendar } from '@/features/program/queries'
import type { AgendaEntry } from './agenda'

/** Everything the office screens cache is under this key. */
export const OFFICE_KEY = 'office'

/** Someone else changed the record since it was read (409, error.stale_version): reload, then change it again. */
export const isStaleVersion = (error: unknown) => (error as AxiosError | undefined)?.response?.status === 409

/** The record is gone (deleted meanwhile). */
export const isGone = (error: unknown) => (error as AxiosError | undefined)?.response?.status === 404

/** The days the API accepts (error.date_out_of_range outside them). */
export const DATE_LIMITS = { min: '2000-01-01', max: '2100-12-31' }
export const inDateLimits = (day: string) => day >= DATE_LIMITS.min && day <= DATE_LIMITS.max

/**
 * The center's lessons between two days, read-only (COM-CAL-001 "Show lessons"): the whole center with program_view,
 * the user's own program with program_own_view only.
 */
export function useLessons(from: string, to: string, enabled = true) {
  const { hasAuthority } = useSession()
  const perspective = hasAuthority('program_view') ? 'CENTER' : 'MINE'
  const allowed = holdsAny(RIGHTS.program, hasAuthority)
  const calendar = useCalendar(from, to, perspective, undefined, enabled && allowed)
  const titles = new Map((calendar.data?.resources ?? []).map(resource => [resource.id, resource.title]))
  const entries: AgendaEntry[] = (calendar.data?.items ?? []).map(item => {
    const room = item.resourceIds.find(id => id.startsWith('room:'))
    const teacher = item.resourceIds.find(id => id.startsWith('teacher:'))
    return {
      id: item.id, kind: 'lesson', date: item.date, startTime: item.startTime, endTime: item.endTime, title: item.title,
      detail: [room && titles.get(room), teacher ? titles.get(teacher) : undefined].filter(Boolean).join(' · ') || undefined,
      readOnly: true, canceled: item.state === 'CANCELED',
      problem: !teacher || item.badges.some(badge => badge.severity === 'HARD'),
    }
  })
  return { ...calendar, entries, allowed, dayStart: calendar.data?.grid.dayStart, dayEnd: calendar.data?.grid.dayEnd }
}
