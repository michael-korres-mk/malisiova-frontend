import { useState } from 'react'
import { useNavigate, useSearch } from '@tanstack/react-router'
import { useTranslation } from 'react-i18next'
import Button from '@mui/material/Button'
import Dialog from '@mui/material/Dialog'
import DialogActions from '@mui/material/DialogActions'
import DialogContent from '@mui/material/DialogContent'
import DialogTitle from '@mui/material/DialogTitle'
import FormControlLabel from '@mui/material/FormControlLabel'
import IconButton from '@mui/material/IconButton'
import Switch from '@mui/material/Switch'
import AddIcon from '@mui/icons-material/Add'
import EditOutlined from '@mui/icons-material/EditOutlined'
import DeleteOutline from '@mui/icons-material/DeleteOutline'
import { formatDateTime } from '@/lib/format'
import { useSession } from '@/lib/session'
import { holdsAny } from '@/lib/access'
import { RIGHTS } from '@/lib/rights'
import { successToast, toastApiError } from '@/lib/toast'
import NoteDialog from './NoteDialog'
import { DoneBox, PriorityPill } from './NoteParts'
import { useDueText, useNoteMutations, useNotes, type OfficeNote } from './notes'

/** The Notes screen (COM-NOTE-001): every note of the center, open first; done ones under "Show done". */
export default function NotesScreen() {
  const { t } = useTranslation()
  const search = useSearch({ from: '/_staff/office/notes' })
  const navigate = useNavigate({ from: '/office/notes' })
  const { hasAuthority } = useSession()
  const editable = holdsAny(RIGHTS.notesEdit, hasAuthority)
  const notes = useNotes(!!search.done)
  const { remove } = useNoteMutations()
  const due = useDueText()
  const [editing, setEditing] = useState<OfficeNote | null>(null)
  const adding = !!search.new && editable

  const [deleting, setDeleting] = useState<OfficeNote | null>(null)
  const del = async (note: OfficeNote) => {
    setDeleting(null)
    try {
      await remove.mutateAsync(note)
      successToast(t('Note deleted'))
    } catch (error) {
      toastApiError(error)
    }
  }

  return (
    <section className="mv-page">
      <header className="mv-page__header mv-program__header">
        <div>
          <h1 className="mv-heading-l">{t('Notes')}</h1>
          <p className="mv-body-s">{t('Notes help')}</p>
        </div>
        {editable && (
          <Button variant="contained" startIcon={<AddIcon />} onClick={() => navigate({ search: prev => ({ ...prev, new: true }) })}>
            {t('Add note')}
          </Button>
        )}
      </header>
      <FormControlLabel
        control={<Switch checked={!!search.done} onChange={event => navigate({ search: prev => ({ ...prev, done: event.target.checked || undefined }) })} />}
        label={t('Show done')}
      />
      {notes.isLoading && <p className="mv-body-s">{t('Loading…')}</p>}
      {notes.isError && <p className="mv-body-s">{t('The notes could not be loaded')}</p>}
      {notes.data && (
        <div className="mv-notes__scroll">
          <table className="mv-notes">
            <thead>
              <tr>
                <th scope="col">{t('Done')}</th>
                <th scope="col">{t('Priority')}</th>
                <th scope="col">{t('Note')}</th>
                <th scope="col">{t('Due')}</th>
                <th scope="col">{t('Added')}</th>
                {editable && <th scope="col"><span className="mv-visually-hidden">{t('Actions')}</span></th>}
              </tr>
            </thead>
            <tbody>
              {notes.data.length === 0 && (
                <tr><td colSpan={editable ? 6 : 5} className="mv-notes__empty">{t(search.done ? 'No notes yet.' : 'No open notes.')}</td></tr>
              )}
              {notes.data.map(note => (
                <tr key={note.id} className={note.done ? 'mv-notes__row--done' : undefined}>
                  <td><DoneBox note={note} /></td>
                  <td><PriorityPill note={note} /></td>
                  <td>
                    <div className="mv-notes__title">{note.title}</div>
                    {note.detail && <div className="mv-body-s mv-notes__detail">{note.detail}</div>}
                  </td>
                  <td>{due(note) || '–'}</td>
                  <td className="mv-body-s">
                    {note.createdBy?.title}{note.createdBy ? ', ' : ''}{formatDateTime(note.createdAt)}
                    {note.done && note.doneAt && <div>{t('Done')}: {formatDateTime(note.doneAt)}</div>}
                  </td>
                  {editable && (
                    <td className="mv-notes__actions">
                      <IconButton aria-label={`${t('Edit')}: ${note.title}`} onClick={() => setEditing(note)}><EditOutlined /></IconButton>
                      <IconButton aria-label={`${t('Delete')}: ${note.title}`} onClick={() => setDeleting(note)}><DeleteOutline /></IconButton>
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {search.done && <p className="mv-body-s">{t('Done notes are deleted 30 days after they are done.')}</p>}
      <Dialog open={!!deleting} onClose={() => setDeleting(null)} maxWidth="xs" fullWidth>
        <DialogTitle>{t('Delete')}</DialogTitle>
        <DialogContent><p className="mv-body">{t('Delete the note "{title}"?', { title: deleting?.title ?? '' })}</p></DialogContent>
        <DialogActions>
          <Button onClick={() => setDeleting(null)}>{t('Cancel')}</Button>
          <Button color="error" variant="contained" onClick={() => deleting && void del(deleting)}>{t('Delete')}</Button>
        </DialogActions>
      </Dialog>
      <NoteDialog open={adding || !!editing} note={editing} onClose={() => {
        setEditing(null)
        if (search.new) navigate({ search: prev => ({ ...prev, new: undefined }) })
      }} />
    </section>
  )
}
