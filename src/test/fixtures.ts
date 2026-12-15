import type { EnrollmentView, GroupView, Ref } from '@/features/organization/types'

const ref = (id: number, title: string): Ref => ({ id, title, enabled: true })

/** A group as `GET v1/groups` returns it; `lessons` as [id, title] pairs. */
export const group = (id: number, title: string, lessons: [number, string][] = [], extra: Partial<GroupView> = {}): GroupView => ({
  id, title, kind: 'CLASS', enabled: true, capacity: null, school: ref(9, 'Κέντρο'), schoolYear: ref(1, '2026-2027'),
  gradeLevel: ref(2, 'Α Γυμνασίου'), responsibleTeacher: null, lessons: lessons.map(([lessonId, name]) => ref(lessonId, name)),
  students: 0, ...extra,
})

/** A group's roster as `GET v1/groups/{id}/students` returns it; students as [id, "Surname Name"] pairs. */
export const roster = (groupId: number, ...students: [number, string][]): EnrollmentView[] =>
  students.map(([id, title]) => ({
    id: id * 10, student: ref(id, title), group: ref(groupId, 'Α1'), kind: 'CLASS', schoolYear: ref(1, '2026-2027'),
    enrolledOn: '2026-09-01', leftOn: null,
  }))
