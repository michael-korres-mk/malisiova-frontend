import { useTranslation } from 'react-i18next'
import Checkbox from '@mui/material/Checkbox'
import { useSession } from '@/lib/session'
import { holdsAny } from '@/lib/access'
import { RIGHTS } from '@/lib/rights'
import { toastApiError } from '@/lib/toast'
import { useNoteMutations, type OfficeNote } from './notes'

/** Priority pill: SOS red, Task amber, Done gray (text, never color alone). */
export function PriorityPill({ note }: { note: OfficeNote }) {
  const { t } = useTranslation()
  const kind = note.done ? 'done' : note.priority === 'SOS' ? 'sos' : 'task'
  return <span className={`mv-note-pill mv-note-pill--${kind}`}>{t(note.done ? 'Done' : note.priority === 'SOS' ? 'SOS' : 'Task')}</span>
}

/** Done checkbox of a note: anyone with the edit right ticks it; others see it read-only. */
export function DoneBox({ note }: { note: OfficeNote }) {
  const { t } = useTranslation()
  const { hasAuthority } = useSession()
  const { setDone } = useNoteMutations()
  const editable = holdsAny(RIGHTS.notesEdit, hasAuthority)
  return (
    <Checkbox
      // Shows the new state at once, while the server records it.
      checked={setDone.isPending ? setDone.variables.done : note.done}
      disabled={!editable || setDone.isPending}
      onChange={event => setDone.mutate({ note, done: event.target.checked }, { onError: toastApiError })}
      slotProps={{ input: { 'aria-label': `${t('Done')}: ${note.title}` } }}
      sx={{ width: 44, height: 44 }}
    />
  )
}

