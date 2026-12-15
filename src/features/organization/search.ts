import { z } from 'zod'
import { dateParam, flagParam, idParam, recordSearchSchema } from '@/components/records/searchParams'
import { GROUP_KINDS } from './types'

/** Groups list filters, kept in the URL. */
export const groupsListSearchSchema = z.object({
  schoolYear: idParam,
  kind: z.enum(GROUP_KINDS as [string, ...string[]]).optional().catch(undefined),
  gradeLevel: idParam,
})

/** A group's screen; `on`: the day whose roster is shown (default today). */
export const groupSearchSchema = recordSearchSchema.extend({ on: dateParam })
export type GroupSearch = z.infer<typeof groupSearchSchema>

/** Students list filters, kept in the URL. */
export const studentsListSearchSchema = z.object({
  q: z.string().optional().catch(undefined),
  schoolYear: idParam,
  group: idParam,
  enabled: flagParam,
})
