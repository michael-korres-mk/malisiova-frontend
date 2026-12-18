import { createFileRoute } from '@tanstack/react-router'
import NotesScreen from '@/features/office/NotesScreen'
import { notesSearchSchema } from '@/features/office/search'
import { tKey } from '@/lib/i18n'
import { RIGHTS } from '@/lib/rights'

export const Route = createFileRoute('/_staff/office/notes')({
  validateSearch: notesSearchSchema,
  staticData: { rights: RIGHTS.notes, breadcrumb: tKey('Notes') },
  component: () => <NotesScreen />,
})
