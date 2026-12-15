import { useQuery } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import api, { type Page } from '@/lib/api'
import { useSession } from '@/lib/session'
import type { FieldConfig, Option } from '@/components/records/types'
import { useGroupRoster, useGroups, useSchoolYears } from '@/features/organization/queries'
import type { GroupDetailView, StudentView } from '@/features/organization/types'
import { gradeLevelsOf, groupOptions, groupsOfGradeLevels, lessonOptionsOf, rosterOptions, schoolYearOptions } from '@/features/organization/groupOptions'

/** A school year id from a filter value (empty: the current year, which the API uses by default). */
const yearOf = (schoolYear: unknown) => (schoolYear == null || schoolYear === '' ? undefined : Number(schoolYear))

/**
 * The centre's grade levels and groups of a school year (default: the current one), as select options; staff only.
 * Grade levels are taken from the groups, so no structure right is needed to list them.
 */
export function useSchoolOptions(enabled = true, schoolYear?: unknown) {
  const { profile, isStaff } = useSession()
  const schoolId = profile?.school?.id
  const groups = useGroups({ schoolYear: yearOf(schoolYear) }, enabled && isStaff)
  const rows = groups.data ?? []

  return {
    schoolId,
    classOptions: gradeLevelsOf(rows),
    departmentOptions: groupOptions(rows),
    /** Groups of the given grade levels (ids). */
    departmentsOfClasses: (classIds: unknown[]) => groupsOfGradeLevels(rows, classIds),
  }
}

/** The groups the signed-in staff member may work with in a school year (default: the current one); the API decides. */
export function useDepartmentOptions(schoolYear?: unknown) {
  return groupOptions(useGroups({ schoolYear: yearOf(schoolYear) }).data)
}

/**
 * Lessons of a group (for a teacher: the ones they teach there), as the current year's group list gives them; a
 * group of another year is read on its own.
 */
export function useLessonOptions(departmentId: unknown) {
  const wanted = departmentId != null && departmentId !== ''
  const groups = useGroups({}, wanted)
  const listed = groups.data?.some(group => String(group.id) === String(departmentId))
  const single = useQuery({
    queryKey: ['lookup', `v1/groups/${departmentId}`],
    queryFn: async () => (await api.get<GroupDetailView>(`v1/groups/${departmentId}`)).data.group,
    enabled: wanted && groups.isSuccess && !listed,
    staleTime: 10 * 60_000,
  })
  return lessonOptionsOf(listed ? groups.data : single.data ? [single.data] : [], departmentId)
}

/** Students who attend or attended a group (those who left included), "Surname Name", alphabetically. */
export function useStudentOptions(departmentId: unknown) {
  const students = useQuery({
    queryKey: ['lookup', 'v1/students', { group: departmentId }],
    queryFn: async () => (await api.get<Page<StudentView>>('v1/students', { params: { group: departmentId, size: ALL } })).data.content,
    enabled: departmentId != null && departmentId !== '',
    staleTime: 10 * 60_000,
  })
  return { options: studentOptions(students.data), loading: students.isLoading }
}

/** Page size that holds every student of a group. */
const ALL = 1000

/** Students who attend a group today, "Surname Name", alphabetically. */
export function useRosterOptions(departmentId: unknown) {
  const roster = useGroupRoster(departmentId)
  return { options: rosterOptions(roster.data), loading: roster.isLoading }
}

/** Filter field: the school year whose groups a list shows (empty: the current year). */
export function useSchoolYearFilter(): FieldConfig {
  const { t } = useTranslation()
  const years = useSchoolYears()
  return {
    id: 'schoolYear', type: 'select', label: t('School Year'), options: schoolYearOptions(years.data),
    hint: t('Empty: the current year'), colSize: 4,
  }
}

interface StudentRow {
  id: number
  firstName: string
  lastName: string
}

export const studentOptions = (students: StudentRow[] = []): Option[] =>
  students
    .map(student => ({ id: student.id, title: `${student.lastName} ${student.firstName}` }))
    .sort((a, b) => a.title.localeCompare(b.title))

/** Ids from a select value that holds option objects. */
export const idsOf = (value: unknown): unknown[] => (Array.isArray(value) ? value : value ? [value] : []).map(item => (item as Option)?.id ?? item)
