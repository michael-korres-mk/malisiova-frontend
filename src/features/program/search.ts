import { z } from 'zod'
import { dateParam, idParam } from '@/components/records/searchParams'

/** The week (any day of it), the view and whose program, kept in the URL. */
export const programSearchSchema = z.object({
  week: dateParam,
  perspective: z.enum(['CENTER', 'GROUP', 'TEACHER', 'ROOM']).optional().catch(undefined),
  id: idParam,
})

/** The state the history of changes is filtered by. */
export const changesSearchSchema = z.object({
  status: z.enum(['OPEN', 'APPLIED', 'REVERTED', 'WITHDRAWN']).optional().catch(undefined),
})
