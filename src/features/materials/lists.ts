import { useQuery } from '@tanstack/react-query'
import api from '@/lib/api'
import type { components } from '@/api/v1'
import type { Option } from '@/components/records/types'
import { useGroups } from '@/features/organization/queries'

export type MaterialListView = components['schemas']['MaterialListView']
export type MaterialItemView = components['schemas']['MaterialItemView']
export type MaterialItemRef = components['schemas']['MaterialItemRef']

/** A lesson's material list for a grade level in the active center (CUR-SYL-001). */
export function useMaterialList(lessonId: unknown, gradeLevelId: unknown) {
  return useQuery({
    queryKey: ['material-list', lessonId, gradeLevelId],
    queryFn: async () => (await api.get<MaterialListView>('v1/materials/lists', { params: { lessonId, gradeLevelId } })).data,
    enabled: !!lessonId && !!gradeLevelId,
  })
}

/** The list's items, depth first, as options titled with their place ("Book › Chapter 2"); hidden ones only if kept. */
export function itemOptions(items: MaterialItemView[] = [], keep: number[] = [], prefix = ''): Option[] {
  return items.flatMap(item => {
    const title = prefix ? `${prefix} › ${item.title}` : item.title
    const own = !item.hidden || keep.includes(item.id) ? [{ id: item.id, title }] : []
    return [...own, ...itemOptions(item.children, keep, title)]
  })
}

/** Lessons taught in the user's groups of a grade level (no structure right needed). */
export function useGradeLevelLessons(gradeLevelId: unknown): Option[] {
  const groups = useGroups({}, !!gradeLevelId)
  const lessons = new Map<number, string>()
  for (const group of groups.data ?? []) {
    if (String(group.gradeLevel?.id) !== String(gradeLevelId)) continue
    for (const lesson of group.lessons ?? []) lessons.set(lesson.id, lesson.title)
  }
  return [...lessons].map(([id, title]) => ({ id, title })).sort((a, b) => a.title.localeCompare(b.title))
}
