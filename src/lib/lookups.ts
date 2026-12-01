import { useQuery } from '@tanstack/react-query'
import api from './api'

/**
 * Reference lists (classes, departments, lessons, students…). They change rarely, so a loaded list is reused for ten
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

export interface DepartmentOption {
  id: number
  title: string
  schoolClass?: { id: number; title: string }
  lesson?: { id: number; title: string }
}

/** One entry per class: a teacher gets one row per lesson they teach in a class. */
export function uniqueDepartments(rows: DepartmentOption[] = []) {
  const byId = new Map<number, DepartmentOption>()
  rows.forEach(row => byId.set(row.id, row))
  return [...byId.values()].sort((a, b) => a.title.localeCompare(b.title))
}
