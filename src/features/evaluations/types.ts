import type { RecordData } from '@/components/records/types'

export interface Evaluation {
  id: number
  studentId: number
  /** The group the evaluation was written in. */
  departmentId?: number
  department?: string
  periodLabel: string
  lessonId?: number | null
  lesson?: string | null
  evaluationDate: string
  author: string
  content: string
  sharedWithGuardians: boolean
}

export const EVALUATION_MAX_LENGTH = 4000

/** Loaded evaluation → form state: the group it was written in becomes `groupId`. */
export const evaluationToForm = (evaluation: RecordData): RecordData => ({ ...evaluation, groupId: evaluation.departmentId ?? null })

/** Form state → request body: only what staff write (author and date are the API's) and the group it is written in. */
export const evaluationPayload = (form: RecordData): RecordData => ({
  id: form.id,
  studentId: form.studentId,
  groupId: form.groupId ?? null,
  periodLabel: form.periodLabel?.trim(),
  lessonId: form.lessonId ?? null,
  content: form.content,
  sharedWithGuardians: !!form.sharedWithGuardians,
})
