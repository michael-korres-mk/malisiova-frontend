import { useQuery } from '@tanstack/react-query'
import type { AxiosError } from 'axios'
import api from '@/lib/api'
import { useLookup } from '@/lib/lookups'
import type { EnrollmentView, GroupKind, GroupView, SchoolYearView } from './types'

/** The current school year, or null when none is set (the API answers 404). */
export function useCurrentSchoolYear(enabled = true) {
  return useQuery({
    queryKey: ['lookup', 'v1/school-years/current'],
    queryFn: async () => {
      try {
        return (await api.get<SchoolYearView>('v1/school-years/current')).data
      } catch (error) {
        if ((error as AxiosError).response?.status === 404) return null
        throw error
      }
    },
    enabled,
    staleTime: 10 * 60_000,
  })
}

/** Every school year (the current one and those before it). */
export const useSchoolYears = (enabled = true) => useLookup<SchoolYearView>('v1/school-years', undefined, enabled)

export interface GroupFilter {
  /** Default: the current school year. */
  schoolYear?: number | null
  school?: number | null
  kind?: GroupKind | null
  gradeLevel?: number | null
}

const present = (filter: GroupFilter) => Object.fromEntries(Object.entries(filter).filter(([, value]) => value != null && value !== ''))

/** Groups the signed-in user works with (each once, with the lessons they may use there). */
export const useGroups = (filter: GroupFilter = {}, enabled = true) => useLookup<GroupView>('v1/groups', present(filter), enabled)

/** Who attends a group on a day (default: today). */
export const useGroupRoster = (groupId: unknown, on?: string, enabled = true) =>
  useLookup<EnrollmentView>(`v1/groups/${groupId}/students`, on ? { on } : undefined, enabled && groupId != null && groupId !== '')
