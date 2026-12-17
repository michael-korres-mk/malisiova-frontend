import { tKey } from '@/lib/i18n'

/** Names of the checker's codes (SCH-CHK-001), for badges; listed so the translation keys are kept. */
export const CONFLICT_NAMES: Record<string, string> = {
  TEACHER_CLASH: tKey('TEACHER_CLASH'),
  ROOM_CLASH: tKey('ROOM_CLASH'),
  STUDENT_CLASH: tKey('STUDENT_CLASH'),
  ROOM_CAPACITY: tKey('ROOM_CAPACITY'),
  CLOSED: tKey('CLOSED'),
  PERSON_UNAVAILABLE: tKey('PERSON_UNAVAILABLE'),
  TEACHER_MEETING: tKey('TEACHER_MEETING'),
  TEACHER_MEETING_BOOKED: tKey('TEACHER_MEETING_BOOKED'),
  OTHER_COMMITMENT: tKey('OTHER_COMMITMENT'),
  OUTSIDE_DAY_HOURS: tKey('OUTSIDE_DAY_HOURS'),
  PERSON_PREFERS_NOT: tKey('PERSON_PREFERS_NOT'),
}

/** Day names by Java's DayOfWeek. */
export const DAY_NAMES: Record<string, string> = {
  MONDAY: tKey('MONDAY'), TUESDAY: tKey('TUESDAY'), WEDNESDAY: tKey('WEDNESDAY'), THURSDAY: tKey('THURSDAY'),
  FRIDAY: tKey('FRIDAY'), SATURDAY: tKey('SATURDAY'), SUNDAY: tKey('SUNDAY'),
}
