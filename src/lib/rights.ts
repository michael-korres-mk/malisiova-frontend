/**
 * The rights each area of the application needs (SEC-NAV-001): any one of them opens it. They are the rights the API
 * checks for the area's data (`@PreAuthorize`), so the menu, the Home cards and the pages' guards agree with the API.
 * Write actions inside a page still check their own `_edit` right.
 */
export const RIGHTS = {
  program: ['program_view', 'program_own_view'],
  programSetup: ['program_view'],
  programChanges: ['program_changes_view'],
  programProposals: ['program_changes_view', 'program_change_proposals_edit', 'program_change_responses_edit'],
  guardianProgramProposals: ['program_change_responses_edit'],
  availability: ['availability_center_view', 'availability_self_edit'],
  guardianAvailability: ['availability_self_edit'],
  attendance: ['attendance_view'],
  grades: ['assessments_view'],
  evaluations: ['evaluations_view'],
  announcements: ['announcements_view'],
  events: ['events_view'],
  taughtMaterials: ['taught_view'],
  materialLists: ['taught_view'],
  knowledgeGaps: ['knowledge_gaps_view'],
  schoolYears: ['general_mainparameter_view'],
  structure: ['structure_view'],
  students: ['students_view'],
  users: ['users_view'],
  // Office (ORG-ROL-003: given to the built-in Secretariat role)
  notes: ['office_notes_view'],
  notesEdit: ['office_notes_edit'],
  calendar: ['calendar_view'],
  calendarEdit: ['calendar_edit'],
  mail: ['mail_view'],
  mailEdit: ['mail_edit'],
  // Write rights the office quick actions need
  announcementsEdit: ['announcements_edit'],
} satisfies Record<string, string[]>

/** Organization opens with any right of the screens under it. */
export const ORGANIZATION_RIGHTS = [...new Set([
  ...RIGHTS.schoolYears, ...RIGHTS.structure, ...RIGHTS.students, ...RIGHTS.users, ...RIGHTS.programSetup,
])]
