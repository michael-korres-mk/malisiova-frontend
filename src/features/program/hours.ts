import i18n from '@/lib/i18n'

/** Numbered hours a lesson or a free time takes (SCH-TT-002); all null at free times. */
export interface HourRefs { firstHour?: number | null; lastHour?: number | null }

/** "3η" (en "3"). */
export const ordinal = (number: number) => i18n.t('hours.ordinal', { n: number })

/** "3η–4η", or "3η" for one hour; empty at free times. */
export function hourRange({ firstHour, lastHour }: HourRefs) {
  if (firstHour == null) return ''
  const last = lastHour ?? firstHour
  return last === firstHour ? ordinal(firstHour) : i18n.t('hours.range', { first: ordinal(firstHour), last: ordinal(last) })
}

/** "3η–4η ώρα", or "3η ώρα" for one hour (en "hour 3–4"); empty at free times. */
export const hourLabel = (refs: HourRefs) => (refs.firstHour == null ? '' : i18n.t('hours.label', { hours: hourRange(refs) }))

/** "5η–6η (18:50–20:30)" on numbered hours, the times alone at free times. */
export const hourTimes = (refs: HourRefs & { startTime: string; endTime: string }) => (refs.firstHour == null
  ? `${refs.startTime}–${refs.endTime}`
  : i18n.t('hours.times', { hours: hourRange(refs), from: refs.startTime, to: refs.endTime }))
