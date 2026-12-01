import { useLookup, uniqueDepartments, type DepartmentOption } from '@/lib/lookups'
import { useSession } from '@/lib/session'
import type { Option } from '@/components/records/types'

/** The center's classes (grade levels) and departments, as select options; staff only. */
export function useSchoolOptions(enabled = true) {
  const { profile, isStaff } = useSession()
  const schoolId = profile?.school?.id
  const classes = useLookup('structures/classes/list', { parent: schoolId }, enabled && isStaff && !!schoolId)
  const departments = useLookup<DepartmentOption>('structures/departments/list', { school: schoolId }, enabled && isStaff && !!schoolId)
  const departmentRows = uniqueDepartments(departments.data)

  return {
    schoolId,
    classOptions: (classes.data ?? []).map(({ id, title }) => ({ id, title })) as Option[],
    departmentOptions: departmentRows.map(({ id, title, schoolClass }) => ({ id, title, schoolClassId: schoolClass?.id })) as Option[],
    /** Departments of the given classes (ids). */
    departmentsOfClasses(classIds: unknown[]) {
      const wanted = new Set(classIds.map(String))
      return departmentRows
        .filter(row => row.schoolClass && wanted.has(String(row.schoolClass.id)))
        .map(({ id, title }) => ({ id, title })) as Option[]
    },
  }
}

/** The classes (departments) the signed-in staff member may work with, as select options (the API decides). */
export function useDepartmentOptions() {
  const { profile } = useSession()
  const departments = useLookup<DepartmentOption>('structures/departments/list', { school: profile?.school?.id })
  return uniqueDepartments(departments.data).map(({ id, title }) => ({ id, title })) as Option[]
}

/** Lessons of a class (for a teacher: the ones they teach there). */
export function useLessonOptions(departmentId: unknown) {
  const lessons = useLookup(`structures/departments/${departmentId}/lessons`, undefined, departmentId != null)
  return (lessons.data ?? []).map(({ id, title }) => ({ id, title })) as Option[]
}

/** Students of a class, "Surname Name", alphabetically. */
export function useStudentOptions(departmentId: unknown) {
  const students = useLookup<StudentRow>('structures/students/list', { department: departmentId }, departmentId != null)
  return { options: studentOptions(students.data), loading: students.isLoading }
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
