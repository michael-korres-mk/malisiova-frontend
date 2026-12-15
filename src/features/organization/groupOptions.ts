import i18n from '@/lib/i18n'
import type { Option } from '@/components/records/types'
import type { EnrollmentView, GroupView, Ref, SchoolYearView } from './types'

/** A group's name: its title, with its kind in brackets when it is not a class ("Α1 (Small group)"). */
export const groupLabel = (group: Pick<GroupView, 'title' | 'kind'>) =>
  group.kind && group.kind !== 'CLASS' ? `${group.title} (${i18n.t(group.kind)})` : group.title

const byTitle = (a: Option, b: Option) => a.title.localeCompare(b.title)

/** Groups as select options, alphabetically; each keeps its grade level (`gradeLevelId`). */
export const groupOptions = (groups: GroupView[] = []): Option[] =>
  groups.map(group => ({ id: group.id, title: groupLabel(group), gradeLevelId: group.gradeLevel?.id })).sort(byTitle)

/** The lessons the caller may work with in a group (as the group list gave them). */
export function lessonOptionsOf(groups: GroupView[] = [], groupId: unknown): Option[] {
  const group = groups.find(item => String(item.id) === String(groupId))
  return (group?.lessons ?? []).map(({ id, title }) => ({ id, title }))
}

/** The grade levels the groups belong to, each once, alphabetically. */
export function gradeLevelsOf(groups: GroupView[] = []): Option[] {
  const levels = new Map<number, Ref>()
  groups.forEach(group => group.gradeLevel && levels.set(group.gradeLevel.id, group.gradeLevel))
  return [...levels.values()].map(({ id, title }) => ({ id, title })).sort(byTitle)
}

/** Groups of the given grade levels (ids), as select options. */
export function groupsOfGradeLevels(groups: GroupView[] = [], gradeLevelIds: unknown[]): Option[] {
  const wanted = new Set(gradeLevelIds.map(String))
  return groupOptions(groups.filter(group => group.gradeLevel && wanted.has(String(group.gradeLevel.id))))
}

/** The students of a roster as select options ("Surname Name"), alphabetically. */
export const rosterOptions = (enrollments: EnrollmentView[] = []): Option[] =>
  enrollments.map(({ student }) => ({ id: student.id, title: student.title })).sort(byTitle)

/** School years as select options, newest first; the current one is marked. */
export const schoolYearOptions = (years: SchoolYearView[] = []): Option[] =>
  [...years]
    .sort((a, b) => (b.startDate ?? '').localeCompare(a.startDate ?? ''))
    .map(year => ({ id: year.id, title: year.current ? `${year.title} (${i18n.t('current')})` : year.title }))
