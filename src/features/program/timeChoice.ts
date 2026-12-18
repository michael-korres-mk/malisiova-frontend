import { toMinutes, timingOn, type HourSetLike, type NumberedHour } from './layout'

/**
 * When a lesson takes place (SCH-TT-002): a run of numbered hours of a set ("3η–4η"), or free times. The numbers are
 * kept as text, as the form fields hold them.
 */
export interface TimeChoice {
  byHours: boolean
  hourSetId?: number | null
  firstHour: string
  lastHour: string
  startTime: string
  endTime: string
}

/** The hours a choice can pick from: those of a set on a day. */
export interface DayHours { hourSetId: number | null; hours: NumberedHour[] }

const NONE: DayHours = { hourSetId: null, hours: [] }

/**
 * The hours of a weekday as of a date: those of the named set, else of the enabled set that lists the weekday as a
 * default day, in the version in force that date (else the next one to come, else the last). None on a free-time day.
 */
export function hoursOf(sets: (HourSetLike & { name?: string })[], weekday: string, date: string, hourSetId?: number | null): DayHours {
  const set = hourSetId != null
    ? sets.find(candidate => candidate.id === hourSetId)
    : sets.find(candidate => candidate.enabled && candidate.defaultDays.includes(weekday))
  if (!set) return NONE
  const timing = timingOn(set.timings, date)
    ?? [...set.timings].sort((a, b) => a.validFrom.localeCompare(b.validFrom)).find(candidate => candidate.validFrom > date)
    ?? set.timings[set.timings.length - 1]
  return timing ? { hourSetId: set.id, hours: [...timing.hours].sort((a, b) => a.number - b.number) } : NONE
}

export const hourAt = (hours: NumberedHour[], number: string) => hours.find(hour => String(hour.number) === number)

/**
 * A first choice for a lesson: by hours when the day has them and the lesson is not one-to-one (owner Q13), from the
 * hour that holds {@code startTime} (else the first), as many hours as {@code count} (a double by default, Q9); free
 * times otherwise.
 */
export function initialChoice(day: DayHours, oneToOne: boolean, startTime = '', endTime = '', count = 2): TimeChoice {
  const free: TimeChoice = { byHours: false, firstHour: '', lastHour: '', startTime, endTime }
  if (!day.hours.length || oneToOne) return free
  return { ...matchHours(day, startTime, endTime, count), startTime, endTime }
}

/**
 * The hours that times take, if they are exactly a run, else the run of {@code count} from the hour holding the start.
 * The set is not named: the server then takes the lesson's own set, else the weekday's, as the dialogs show.
 */
export function matchHours(day: DayHours, startTime: string, endTime: string, count: number): TimeChoice {
  const { hours } = day
  const first = hours.find(hour => hour.startTime === startTime)
  const last = first && hours.find(hour => hour.endTime === endTime && hour.number >= first.number)
  if (first && last) {
    return { byHours: true, firstHour: String(first.number), lastHour: String(last.number), startTime, endTime }
  }
  const start = startTime ? toMinutes(startTime) : -1
  const holding = hours.find(hour => start >= toMinutes(hour.startTime) && start < toMinutes(hour.endTime))
    ?? hours.find(hour => toMinutes(hour.startTime) >= start) ?? hours[0]
  const lastNumber = Math.min(holding.number + Math.max(1, count) - 1, hours[hours.length - 1].number)
  return { byHours: true, firstHour: String(holding.number), lastHour: String(lastNumber), startTime, endTime }
}

/** A choice from what the free-times finder offered: its hours when it has them, else its times. */
export const choiceOfTime = (time: { startTime: string; endTime: string; hourSetId?: number | null; firstHour?: number | null; lastHour?: number | null }): TimeChoice => (
  time.firstHour == null
    ? { byHours: false, firstHour: '', lastHour: '', startTime: time.startTime, endTime: time.endTime }
    : { byHours: true, hourSetId: time.hourSetId, firstHour: String(time.firstHour), lastHour: String(time.lastHour ?? time.firstHour), startTime: time.startTime, endTime: time.endTime })

/** Whether the choice names a time: an hour, or a start time. */
export const choiceReady = (choice: TimeChoice) => (choice.byHours ? !!choice.firstHour : !!choice.startTime)

/**
 * The request fields of a choice: hourSetId, firstHour and lastHour by hours (the set left to the server when it is
 * the day's own), else startTime and endTime (an empty end left out: the server's default length).
 */
export function timeFields(choice: TimeChoice): { hourSetId?: number; firstHour?: number; lastHour?: number; startTime?: string; endTime?: string } {
  if (choice.byHours) {
    return {
      ...(choice.hourSetId != null ? { hourSetId: choice.hourSetId } : {}),
      firstHour: Number(choice.firstHour),
      lastHour: Number(choice.lastHour || choice.firstHour),
    }
  }
  return { startTime: choice.startTime || undefined, endTime: choice.endTime || undefined }
}

/** The clock times of a choice on its hours (the times kept at free times). */
export function choiceTimes(choice: TimeChoice, day: DayHours): { startTime: string; endTime: string } {
  if (!choice.byHours) return { startTime: choice.startTime, endTime: choice.endTime }
  const first = hourAt(day.hours, choice.firstHour)
  const last = hourAt(day.hours, choice.lastHour || choice.firstHour)
  return { startTime: first?.startTime ?? '', endTime: last?.endTime ?? '' }
}

/** A choice by hours on a day without hours is shown and sent as the free times it holds. */
export const onDay = (choice: TimeChoice, day: DayHours): TimeChoice => (choice.byHours && !day.hours.length ? { ...choice, byHours: false } : choice)

/** Whether a choice differs from where a lesson is now (another set named counts). */
export function choiceChanged(choice: TimeChoice, now: { startTime: string; endTime: string; hourSetId?: number | null; firstHour?: number | null; lastHour?: number | null }) {
  if (choice.byHours !== (now.firstHour != null)) return true
  if (choice.byHours && choice.hourSetId != null && now.hourSetId != null && choice.hourSetId !== now.hourSetId) return true
  return choice.byHours
    ? choice.firstHour !== String(now.firstHour) || (choice.lastHour || choice.firstHour) !== String(now.lastHour ?? now.firstHour)
    : choice.startTime !== now.startTime || choice.endTime !== now.endTime
}
