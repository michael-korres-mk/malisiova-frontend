import { z } from 'zod'
import { dateParam, idParam } from '@/components/records/searchParams'

/** The group, day and lesson of the sheet, kept in the URL (the day defaults to today). */
export const attendanceSearchSchema = z.object({ department: idParam, date: dateParam, session: idParam })
