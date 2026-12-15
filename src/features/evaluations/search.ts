import { z } from 'zod'
import { idParam, recordSearchSchema } from '@/components/records/searchParams'

/** The list's filters, kept in the URL. */
export const evaluationsListSearchSchema = z.object({ schoolYear: idParam, department: idParam, student: idParam })

export const evaluationSearchSchema = recordSearchSchema.extend({ student: idParam, department: idParam })
export type EvaluationSearch = z.infer<typeof evaluationSearchSchema>
