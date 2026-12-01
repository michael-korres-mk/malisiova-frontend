import CheckIcon from '@mui/icons-material/Check'
import ScheduleIcon from '@mui/icons-material/Schedule'
import CloseIcon from '@mui/icons-material/Close'
import RemoveIcon from '@mui/icons-material/Remove'
import type { RecordData } from '@/components/records/types'

export type AttendanceStatus = 'PRESENT' | 'LATE' | 'ABSENT'

export const STATUSES: AttendanceStatus[] = ['PRESENT', 'LATE', 'ABSENT']

/** Each status has a colour, an icon and its name, so meaning never depends on colour alone. */
export const STATUS_STYLE: Record<AttendanceStatus, { css: string; choice: string; icon: typeof CheckIcon }> = {
  PRESENT: { css: 'mv-status--present', choice: 'mv-choice--present', icon: CheckIcon },
  LATE: { css: 'mv-status--late', choice: 'mv-choice--late', icon: ScheduleIcon },
  ABSENT: { css: 'mv-status--absent', choice: 'mv-choice--absent', icon: CloseIcon },
}

export const statusStyle = (status: string) =>
  STATUS_STYLE[status as AttendanceStatus] ?? { css: 'mv-status--neutral', choice: '', icon: RemoveIcon }

export interface SheetEntry {
  studentId: number
  studentName: string
  status: AttendanceStatus | null
  justified: boolean
  note: string
}

/** Only lateness and absences can be justified. */
export const justifiable = (status: unknown) => status === 'LATE' || status === 'ABSENT'

export const recordedCount = (entries: SheetEntry[] = []) => entries.filter(entry => entry.status).length

/** Everyone not yet recorded is present; choices already made stay. */
export const markAllPresent = (entries: SheetEntry[] = []): SheetEntry[] =>
  entries.map(entry => (entry.status ? entry : { ...entry, status: 'PRESENT' }))

/** The sheet as the API returns it → form state (the class, lesson and date it was asked for, plus the roster). */
export function sheetToForm(key: RecordData, sheet: RecordData): RecordData {
  const entries = ((sheet.entries ?? []) as Partial<SheetEntry>[]).map(entry => ({
    studentId: entry.studentId,
    studentName: entry.studentName ?? '',
    status: entry.status ?? null,
    justified: !!entry.justified,
    note: entry.note || '',
  }))
  return { department: key.department, lesson: key.lesson, date: key.date, entries }
}

/** Form state → request body: recorded students only; "justified" only where it applies. */
export function sheetPayload(form: RecordData): RecordData {
  return {
    departmentId: form.department,
    lessonId: form.lesson,
    date: form.date,
    entries: ((form.entries ?? []) as SheetEntry[])
      .filter(entry => entry.status)
      .map(({ studentId, status, justified, note }) => ({ studentId, status, justified: justified && justifiable(status), note })),
  }
}
