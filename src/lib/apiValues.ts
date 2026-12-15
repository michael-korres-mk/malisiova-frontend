import { tKey } from './i18n'

/**
 * Enum values the API sends that screens show translated (through t() or the "translate" column format). Listed
 * here so the key extractor keeps their translations; keep in step with the backend enums named below.
 */
export const API_VALUE_KEYS = [
  // assessments/EvaluationType
  tKey('TEAM_WORK'), tKey('WRITTEN_TEST'), tKey('ORAL_TEST'), tKey('HOURLY_WRITTEN_TEST'), tKey('SHORT_WRITTEN_TEST'),
  tKey('PERSONAL_COMPOSITION_EXERCISE'), tKey('PERSONAL_INTERDISCIPLINARY_PROJECT'), tKey('GROUP_COMPOSITION_EXERCISE'),
  tKey('GROUP_INTERDISCIPLINARY_PROJECT'),
  // announcements/AnnouncementType
  tKey('EXTRAORDINARY'), tKey('SCHEDULED'),
  // events/EventType, events/ParticipationType
  tKey('SCHOOL_EVENT'), tKey('SCHOOL_TRIP'), tKey('SCHOOL_TRIP_WALK'), tKey('SCHOOL_TRIP_DAY_TRIP'), tKey('SCHOOL_TRIP_MULTIDAY_TRIP'),
  tKey('APPROVAL'), tKey('STATEMENT'),
  // attendance/AttendanceStatus
  tKey('PRESENT'), tKey('LATE'), tKey('ABSENT'),
  // organization/GroupKind, shared/model/Gender
  tKey('CLASS'), tKey('SMALL_GROUP'), tKey('ONE_TO_ONE'), tKey('MALE'), tKey('FEMALE'),
] as const
