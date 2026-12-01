import { z } from 'zod'
import { dateParam, idParam } from '@/components/records/searchParams'

/** The list's filters, kept in the URL. */
export const materialsSearchSchema = z.object({
  schoolClass: idParam, department: idParam, lesson: idParam, taughtfrom: dateParam, taughto: dateParam, availableUntil: dateParam,
})
