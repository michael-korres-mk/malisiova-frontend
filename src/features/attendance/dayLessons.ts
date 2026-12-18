import { useQuery } from '@tanstack/react-query'
import api from '@/lib/api'
import type { components } from '@/api/v1'
import type { Option } from '@/components/records/types'
import { hourTimes } from '@/features/program/hours'

export type DayLesson = components['schemas']['DayLessonView']

/** A group's stored lessons on a day that the reader may work with (attendance, taught material). */
export function useDayLessons(groupId: unknown, date: unknown) {
  return useQuery({
    // Under the attendance records' key, so saving a sheet refreshes the recorded counts and "not held".
    queryKey: ['records', 'attendance', 'day-lessons', groupId, date],
    queryFn: async () => (await api.get<DayLesson[]>('v1/attendance/lessons', { params: { groupId, date } })).data,
    enabled: !!groupId && !!date,
    staleTime: 30_000,
  })
}

/** "16:00–16:45 Μαθηματικά" ("3η–4η (17:00–18:40) Μαθηματικά" on numbered hours), marked when canceled or not held. */
export function dayLessonOptions(lessons: DayLesson[] | undefined, t: (key: string) => string): Option[] {
  return (lessons ?? []).map(lesson => ({
    id: lesson.sessionId,
    title: `${hourTimes(lesson)} ${lesson.lesson.title}`
      + (lesson.status === 'CANCELED' ? ` (${t('canceled')})` : lesson.held === false ? ` (${t('not held')})` : ''),
  }))
}
