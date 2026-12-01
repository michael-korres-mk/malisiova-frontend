import type { RecordData } from '@/components/records/types'

export interface Evaluation {
  id: number
  studentId: number
  periodLabel: string
  lessonId?: number | null
  lesson?: string | null
  evaluationDate: string
  author: string
  content: string
  sharedWithGuardians: boolean
}

export const EVALUATION_MAX_LENGTH = 4000

/** Form state → request body: only what staff write (author, date and class are the API's). */
export const evaluationPayload = (form: RecordData): RecordData => ({
  id: form.id,
  studentId: form.studentId,
  periodLabel: form.periodLabel?.trim(),
  lessonId: form.lessonId ?? null,
  content: form.content,
  sharedWithGuardians: !!form.sharedWithGuardians,
})
