import { useQuery } from '@tanstack/react-query'
import api from './api'

/**
 * Reference lists (school years, groups, lessons, students…). They change rarely, so a loaded list is reused for ten
 * minutes before it is fetched again.
 */
export function useLookup<T = { id: number; title: string }>(path: string, params?: Record<string, unknown>, enabled = true) {
  return useQuery({
    queryKey: ['lookup', path, params],
    queryFn: async () => (await api.get<T[]>(path, { params })).data,
    enabled,
    staleTime: 10 * 60_000,
  })
}
