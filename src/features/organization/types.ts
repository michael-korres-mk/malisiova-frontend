/**
 * Records of the versioned API (`/api/v1`) for school years, the center's structure (lessons, grade levels, groups)
 * and students, generated from the API contract `openapi/v1.yaml` (spec-first, ADR-0007; `npm run api:sync`).
 * Dates are `YYYY-MM-DD` strings.
 */
import type { components } from '@/api/v1'

type Schemas = components['schemas']

/** Something the API names by id and title (backend RefDTO). */
export type Ref = Schemas['RefDTO']

/** What a group is: a class, a small group or a one-to-one lesson. */
export type GroupKind = Schemas['GroupKind']
export const GROUP_KINDS: GroupKind[] = ['CLASS', 'SMALL_GROUP', 'ONE_TO_ONE']

export type Gender = Schemas['Gender']

/** `/v1/school-years`: a school year and whether it is the current one. */
export type SchoolYearView = Schemas['SchoolYearView']

export type SchoolYearRequest = Schemas['SchoolYearRequest']

/** `/v1/lessons`: a lesson (subject) of the catalog. */
export type LessonView = Schemas['LessonView']

export type LessonRequest = Schemas['LessonRequest']

/** `/v1/grade-levels`: a grade level and its lessons. */
export type GradeLevelView = Schemas['GradeLevelView']

export type GradeLevelRequest = Schemas['GradeLevelRequest']

/** Body of `PUT /v1/grade-levels/{id}/lessons`: replaces the grade level's lessons. */
export type LessonIdsRequest = Schemas['LessonIdsRequest']

/**
 * `/v1/groups`: a group of a school year. `lessons`: the lessons the caller may work with in it (a teacher: those
 * they teach there); `students`: how many attend it today.
 */
export type GroupView = Schemas['GroupView']

/** `GET /v1/groups/{id}`: the group with its teacher assignments. */
export type GroupDetailView = Schemas['GroupDetailView']

/** Body of `POST /v1/groups` and `PUT /v1/groups/{id}`; school year and grade level cannot change later. */
export type GroupRequest = Schemas['GroupRequest']

/** A teacher assigned to a group, for one lesson or (no lesson) for all of them. */
export type AssignmentView = Schemas['AssignmentView']

export type AssignmentRequest = Schemas['AssignmentRequest']

/** A student's enrollment in a group; `leftOn`: the first day no longer in it. */
export type EnrollmentView = Schemas['EnrollmentView']

/** Body of `POST /v1/groups/{id}/students`; `enrolledOn` defaults to today. */
export type EnrollRequest = Schemas['EnrollRequest']

/** Body of `POST /v1/groups/{id}/students/{studentId}/withdraw`; `leftOn` defaults to today. */
export type WithdrawRequest = Schemas['WithdrawRequest']

/** `/v1/students`: a student registered at a center; `title` is the full name. */
export type StudentView = Schemas['StudentView']

/** `GET /v1/students/{id}`: the student, their groups in every year, and their guardians (null without students_view). */
export type StudentDetailView = Schemas['StudentDetailView']

/** Body of `POST /v1/students` and `PUT /v1/students/{id}`; `groupIds`: groups to enroll a new student in from today. */
export type StudentRequest = Schemas['StudentRequest']

/** Body of `POST /v1/guardians/claim`: a guardian finds their child by center and registration number. */
export type ClaimChildRequest = Schemas['ClaimChildRequest']

/** `/v1/staff`: a staff member of the active center and their roles there, ended ones included (phase R, slice R3). */
export type StaffView = Schemas['StaffView']

/** A role held at the active center for a period; `current`: held today. */
export type MembershipView = Schemas['MembershipView']
