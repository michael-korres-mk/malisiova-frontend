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
  OFF_HOURS: tKey('OFF_HOURS'),
  PERSON_PREFERS_NOT: tKey('PERSON_PREFERS_NOT'),
}

/** Day names by Java's DayOfWeek. */
export const DAY_NAMES: Record<string, string> = {
  MONDAY: tKey('MONDAY'), TUESDAY: tKey('TUESDAY'), WEDNESDAY: tKey('WEDNESDAY'), THURSDAY: tKey('THURSDAY'),
  FRIDAY: tKey('FRIDAY'), SATURDAY: tKey('SATURDAY'), SUNDAY: tKey('SUNDAY'),
}

/** What a step of a change did, for the history (SCH-CHG-001); the undo steps read as what they restore. */
export const OPERATION_NAMES: Record<string, string> = {
  MOVE_SESSION: tKey('MOVE_SESSION'), CHANGE_ROOM: tKey('CHANGE_ROOM'), CHANGE_TEACHER: tKey('CHANGE_TEACHER'),
  CANCEL_SESSION: tKey('CANCEL_SESSION'), ADD_SESSION: tKey('ADD_SESSION'), CHANGE_PARTICIPANTS: tKey('CHANGE_PARTICIPANTS'),
  CHANGE_SLOT_FROM: tKey('CHANGE_SLOT_FROM'), END_SLOT_FROM: tKey('END_SLOT_FROM'), ADD_SLOT: tKey('ADD_SLOT'),
  REMOVE_MEETING_SLOT: tKey('REMOVE_MEETING_SLOT'), CANCEL_MEETING: tKey('CANCEL_MEETING'),
  RESTORE_SESSION: tKey('RESTORE_SESSION'), REMOVE_SESSION: tKey('REMOVE_SESSION'), RESTORE_SLOT_END: tKey('RESTORE_SLOT_END'),
  REMOVE_SLOT: tKey('REMOVE_SLOT'), RESTORE_MEETING_SLOT: tKey('RESTORE_MEETING_SLOT'), RESTORE_MEETING: tKey('RESTORE_MEETING'),
  SET_SLOT_HOURS: tKey('SET_SLOT_HOURS'), CLEAR_SLOT_HOURS: tKey('CLEAR_SLOT_HOURS'), RETIME_HOURS: tKey('RETIME_HOURS'),
  FOLLOW_HOURS: tKey('FOLLOW_HOURS'), REMOVE_HOUR_TIMING: tKey('REMOVE_HOUR_TIMING'),
}

/** A change's state as the history shows it. */
export const CHANGE_STATUS_NAMES: Record<string, string> = {
  OPEN: tKey('Open proposal'), APPLIED: tKey('Applied'), REVERTED: tKey('Undone'), WITHDRAWN: tKey('Withdrawn'),
}

/** Weekdays in order, by Java's DayOfWeek. */
export const DAYS = ['MONDAY', 'TUESDAY', 'WEDNESDAY', 'THURSDAY', 'FRIDAY', 'SATURDAY', 'SUNDAY'] as const

/** An answer to a proposal (SCH-RES-001). */
export const ANSWER_NAMES: Record<string, string> = {
  PENDING: tKey('No answer yet'), ACCEPTED: tKey('Accepted'), DECLINED: tKey('Declined'),
}

/** Where an open proposal stands. */
export const STAGE_NAMES: Record<string, string> = {
  WAITING: tKey('Waiting for answers'), BLOCKED: tKey('A teacher declined'), READY: tKey('Ready to finalize'),
}

/** How an answer was given; those not in the app are recorded by the secretariat. */
export const CONSTRAINT_KIND_NAMES: Record<'UNAVAILABLE' | 'PREFER_NOT', string> = {
  UNAVAILABLE: tKey('Unavailable'), PREFER_NOT: tKey('Better not'),
}

export const CONSTRAINT_SOURCE_NAMES: Record<'SELF' | 'GUARDIAN' | 'CENTER', string> = {
  SELF: tKey('the teacher'), GUARDIAN: tKey('the guardian'), CENTER: tKey('the center'),
}

export const HOLIDAY_KIND_NAMES: Record<'PUBLIC_HOLIDAY' | 'SCHOOL_BREAK' | 'SCHOOL_DAY_OFF', string> = {
  PUBLIC_HOLIDAY: tKey('Public holiday'), SCHOOL_BREAK: tKey('School break'), SCHOOL_DAY_OFF: tKey('School day off'),
}

export const CHANNEL_NAMES: Record<string, string> = {
  APP: tKey('in the app'), PHONE: tKey('by phone'), IN_PERSON: tKey('in person'), OTHER: tKey('another way'),
}

/** What looks like a slip in a set of numbered hours (SCH-TT-002); accepted, shown as warnings. */
export const HOUR_WARNING_NAMES: Record<string, string> = {
  NO_BREAK: tKey('No break before this hour'), UNUSUAL_LENGTH: tKey('Unusual length'),
}
