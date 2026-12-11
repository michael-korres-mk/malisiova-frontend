/**
 * Records of the versioned API (`/api/v1`) for school years, the centre's structure (lessons, grade levels, groups)
 * and students. Field for field from the backend's `organization` records; dates are `YYYY-MM-DD` strings.
 */

/** Something the API names by id and title (backend RefDTO). */
export interface Ref {
  id: number
  title: string
  enabled: boolean
}

/** What a group is: a class, a small group or a one-to-one lesson. */
export type GroupKind = 'CLASS' | 'SMALL_GROUP' | 'ONE_TO_ONE'
export const GROUP_KINDS: GroupKind[] = ['CLASS', 'SMALL_GROUP', 'ONE_TO_ONE']

export type Gender = 'MALE' | 'FEMALE'

/** `/v1/school-years`: a school year and whether it is the current one. */
export interface SchoolYearView {
  id: number
  title: string
  startDate: string
  endDate: string
  current: boolean
  enabled: boolean
}

export interface SchoolYearRequest {
  title: string
  startDate: string
  endDate: string
  enabled: boolean
}

/** `/v1/lessons`: a lesson (subject) of the catalogue. */
export interface LessonView {
  id: number
  title: string
  description?: string | null
  enabled: boolean
}

export interface LessonRequest {
  title: string
  description?: string | null
  enabled: boolean
}

/** `/v1/grade-levels`: a grade level and its lessons. */
export interface GradeLevelView {
  id: number
  title: string
  description?: string | null
  ordering?: number | null
  enabled: boolean
  lessons: Ref[]
}

export interface GradeLevelRequest {
  title: string
  description?: string | null
  ordering?: number | null
  enabled: boolean
}

/** Body of `PUT /v1/grade-levels/{id}/lessons`: replaces the grade level's lessons. */
export interface LessonIdsRequest {
  lessonIds: number[]
}

/**
 * `/v1/groups`: a group of a school year. `lessons`: the lessons the caller may work with in it (a teacher: those
 * they teach there); `students`: how many attend it today.
 */
export interface GroupView {
  id: number
  title: string
  description?: string | null
  kind: GroupKind
  capacity?: number | null
  enabled: boolean
  school?: Ref | null
  schoolYear?: Ref | null
  gradeLevel?: Ref | null
  responsibleTeacher?: Ref | null
  lessons: Ref[]
  students: number
}

/** `GET /v1/groups/{id}`: the group with its teacher assignments. */
export interface GroupDetailView {
  group: GroupView
  teachers: AssignmentView[]
}

/** Body of `POST /v1/groups` and `PUT /v1/groups/{id}`; school year and grade level cannot change later. */
export interface GroupRequest {
  title: string
  description?: string | null
  kind: GroupKind
  capacity?: number | null
  enabled: boolean
  schoolId?: number | null
  schoolYearId?: number | null
  gradeLevelId?: number | null
  responsibleTeacherId?: number | null
}

/** A teacher assigned to a group, for one lesson or (no lesson) for all of them. */
export interface AssignmentView {
  id: number
  teacher: Ref
  lesson?: Ref | null
}

export interface AssignmentRequest {
  teacherId: number
  lessonId?: number | null
}

/** A student's enrolment in a group; `leftOn`: the first day no longer in it. */
export interface EnrolmentView {
  id: number
  student: Ref
  group: Ref
  kind: GroupKind
  schoolYear: Ref
  enrolledOn: string
  leftOn?: string | null
}

/** Body of `POST /v1/groups/{id}/students`; `enrolledOn` defaults to today. */
export interface EnrolRequest {
  studentId: number
  enrolledOn?: string | null
}

/** Body of `POST /v1/groups/{id}/students/{studentId}/withdraw`; `leftOn` defaults to today. */
export interface WithdrawRequest {
  leftOn?: string | null
}

/** `/v1/students`: a student registered at a centre; `title` is the full name. */
export interface StudentView {
  id: number
  title: string
  firstName: string
  secondName?: string | null
  thirdName?: string | null
  lastName: string
  secondLastName?: string | null
  fatherFirstName?: string | null
  motherFirstName?: string | null
  birthDate?: string | null
  registrationNumber?: string | null
  gender?: Gender | null
  enabled: boolean
  school?: Ref | null
}

/** `GET /v1/students/{id}`: the student, their groups in every year, and their guardians (null without students_view). */
export interface StudentDetailView {
  student: StudentView
  enrolments: EnrolmentView[]
  guardians: Ref[] | null
}

/** Body of `POST /v1/students` and `PUT /v1/students/{id}`; `groupIds`: groups to enrol a new student in from today. */
export interface StudentRequest {
  firstName: string
  secondName?: string | null
  thirdName?: string | null
  lastName: string
  secondLastName?: string | null
  fatherFirstName?: string | null
  motherFirstName?: string | null
  birthDate?: string | null
  registrationNumber?: string | null
  gender?: Gender | null
  enabled: boolean
  schoolId?: number | null
  groupIds?: number[]
}

/** Body of `POST /v1/guardians/claim`: a guardian finds their child by centre and registration number. */
export interface ClaimChildRequest {
  schoolId: number
  registrationNumber: string
}
