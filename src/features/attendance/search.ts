import { z } from 'zod'
import { dateParam, idParam } from '@/components/records/searchParams'

/** The class, lesson and day of the sheet, kept in the URL (the day defaults to today). */
export const attendanceSearchSchema = z.object({ department: idParam, lesson: idParam, date: dateParam })
