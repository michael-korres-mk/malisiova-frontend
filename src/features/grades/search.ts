import { z } from 'zod'
import { idParam, recordSearchSchema } from '@/components/records/searchParams'

/** The list's filter, kept in the URL. */
export const gradesListSearchSchema = z.object({ schoolYear: idParam, department: idParam })

export const gradeSearchSchema = recordSearchSchema.extend({ department: idParam })
export type GradeSearch = z.infer<typeof gradeSearchSchema>
