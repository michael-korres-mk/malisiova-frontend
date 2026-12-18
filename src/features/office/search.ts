import { z } from 'zod'
import { dateParam } from '@/components/records/searchParams'

/** The calendar's view (Week by default, COM-CAL-001), day and lessons toggle, kept in the URL. */
export const calendarSearchSchema = z.object({
  view: z.enum(['day', 'week', 'month']).optional().catch(undefined),
  date: dateParam,
  lessons: z.coerce.boolean().optional().catch(undefined),
  /** Opens the new-appointment form (Home's "New event" quick action). */
  new: z.coerce.boolean().optional().catch(undefined),
})

/** Notes: done ones too ("Show done"), and the add form. */
export const notesSearchSchema = z.object({
  done: z.coerce.boolean().optional().catch(undefined),
  new: z.coerce.boolean().optional().catch(undefined),
})
