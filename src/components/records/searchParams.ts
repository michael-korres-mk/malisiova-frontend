import { z } from 'zod'

/**
 * Zod schemas of search parameters, for the routes' `validateSearch`. A value that does not fit is dropped rather
 * than failing the page (an old or hand-edited link still opens).
 */

/** A positive whole number from the search string (e.g. ?department=5), or undefined. */
export const idParam = z.coerce.number().int().positive().optional().catch(undefined)

/**
 * Search parameters shared by the record screens: `mode=new` (a new record), `mode=view` (read-only) or
 * `mode=copy` (a new record that starts as a copy of the one in the path); without one, a record in the path opens
 * for editing.
 */
export const recordSearchSchema = z.object({
  mode: z.enum(['new', 'view', 'copy']).optional().catch(undefined),
})

export type RecordSearch = z.infer<typeof recordSearchSchema>

export const validateRecordSearch = (search: Record<string, unknown>): RecordSearch => recordSearchSchema.parse(search)

/** A date (YYYY-MM-DD) from the search string, or undefined. */
export const dateParam = z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional().catch(undefined)

/** true / false from the search string, or undefined. */
export const flagParam = z.boolean().optional().catch(undefined)
