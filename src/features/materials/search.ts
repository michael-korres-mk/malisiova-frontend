import { z } from 'zod'
import { dateParam, idParam } from '@/components/records/searchParams'

/** The list's filters, kept in the URL. */
export const materialsSearchSchema = z.object({
  groupId: idParam, lessonId: idParam, from: dateParam, to: dateParam,
})

/** The material list being edited (lesson and grade level), kept in the URL. */
export const materialListSearchSchema = z.object({ gradeLevelId: idParam, lessonId: idParam })

/** The gaps list's filters, kept in the URL. */
export const gapsSearchSchema = z.object({
  status: z.enum(['OPEN', 'CLOSED']).optional().catch(undefined), groupId: idParam, lessonId: idParam,
})
