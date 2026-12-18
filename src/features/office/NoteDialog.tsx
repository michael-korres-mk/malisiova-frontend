import { useState, type FormEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { useQueryClient } from '@tanstack/react-query'
import Alert from '@mui/material/Alert'
import Button from '@mui/material/Button'
import Dialog from '@mui/material/Dialog'
import DialogActions from '@mui/material/DialogActions'
import DialogContent from '@mui/material/DialogContent'
import DialogTitle from '@mui/material/DialogTitle'
import FormControlLabel from '@mui/material/FormControlLabel'
import FormLabel from '@mui/material/FormLabel'
import Radio from '@mui/material/Radio'
import RadioGroup from '@mui/material/RadioGroup'
import TextField from '@mui/material/TextField'
import { isoDateTimeLocal, apiDateTime } from '@/lib/format'
import { successToast, toastApiError } from '@/lib/toast'
import { useLatestNote, useNoteMutations, type NotePriority, type OfficeNote } from './notes'
import { DATE_LIMITS, inDateLimits, isGone, isStaleVersion, OFFICE_KEY } from './queries'

/** Add or change an office note (COM-NOTE-001): priority, title, detail and an optional due time. */
export default function NoteDialog({ note, open, onClose }: { note?: OfficeNote | null, open: boolean, onClose: () => void }) {
  return open ? <NoteEditor key={note?.id ?? 'new'} note={note ?? undefined} onClose={onClose} /> : null
}

/** Keeps the note the form starts from: the one opened, or the latest after a stale save is reloaded. */
function NoteEditor({ note, onClose }: { note?: OfficeNote, onClose: () => void }) {
  const latest = useLatestNote()
  const [current, setCurrent] = useState(note)
  const [round, setRound] = useState(0)
  const [gone, setGone] = useState(false)
  const reload = async () => {
    try {
      const fresh = await latest(note!.id)
      if (fresh) {
        setCurrent(fresh)
        setRound(value => value + 1)
      } else {
        setGone(true)
      }
    } catch (error) {
      toastApiError(error)
    }
  }
  return <NoteForm key={round} note={current} gone={gone} onGone={() => setGone(true)} onReload={reload} onClose={onClose} />
}

function NoteForm({ note, gone, onGone, onReload, onClose }: {
  note?: OfficeNote, gone: boolean, onGone: () => void, onReload: () => Promise<void>, onClose: () => void
}) {
  const { t } = useTranslation()
  const queryClient = useQueryClient()
  const { save } = useNoteMutations()
  const [priority, setPriority] = useState<NotePriority>(note?.priority ?? 'TASK')
  const [title, setTitle] = useState(note?.title ?? '')
  const [detail, setDetail] = useState(note?.detail ?? '')
  const [due, setDue] = useState(note?.dueAt ? isoDateTimeLocal(note.dueAt) : '')
  const [tried, setTried] = useState(false)
  const [stale, setStale] = useState(false)
  const [reloading, setReloading] = useState(false)
  const missing = !title.trim()
  const badDue = !!due && !inDateLimits(due.slice(0, 10))

  const submit = async (event: FormEvent) => {
    event.preventDefault()
    setTried(true)
    if (missing || badDue || stale || gone) return
    try {
      await save.mutateAsync({
        id: note?.id,
        request: { priority, title: title.trim(), detail: detail.trim() || null, dueAt: due ? apiDateTime(due) : null, ...(note ? { version: note.version } : {}) },
      })
      successToast(t(note ? 'Note saved' : 'Note added'))
      onClose()
    } catch (error) {
      if (note && isStaleVersion(error)) {
        setStale(true)
        void queryClient.invalidateQueries({ queryKey: [OFFICE_KEY, 'notes'] })
      } else if (note && isGone(error)) {
        onGone()
        void queryClient.invalidateQueries({ queryKey: [OFFICE_KEY, 'notes'] })
      } else {
        toastApiError(error)
      }
    }
  }

  const reload = async () => {
    setReloading(true)
    await onReload()
    setReloading(false)
  }

  return (
    <Dialog open onClose={onClose} fullWidth maxWidth="sm" slotProps={{ paper: { component: 'form', onSubmit: submit, noValidate: true } as object }}>
      <DialogTitle>{t(note ? 'Edit note' : 'Add note')}</DialogTitle>
      <DialogContent sx={{ display: 'grid', gap: 2, pt: '8px !important' }}>
        {gone && <Alert severity="warning">{t('This note was deleted meanwhile.')}</Alert>}
        {stale && !gone && (
          <Alert severity="warning" action={<Button color="inherit" size="small" onClick={reload} disabled={reloading}>{t('Load the latest version')}</Button>}>
            {t('Someone else changed this note meanwhile, so your changes were not saved. Load the latest version, then make your changes again.')}
          </Alert>
        )}
        <div>
          <FormLabel id="mv-note-priority">{t('Priority')}</FormLabel>
          <RadioGroup row aria-labelledby="mv-note-priority" value={priority} onChange={event => setPriority(event.target.value as NotePriority)}>
            <FormControlLabel value="SOS" control={<Radio />} label={t('SOS')} />
            <FormControlLabel value="TASK" control={<Radio />} label={t('Task')} />
          </RadioGroup>
        </div>
        <TextField label={t('Title')} value={title} onChange={event => setTitle(event.target.value)} required autoFocus
          error={tried && missing} helperText={tried && missing ? t('Please fill in this field') : undefined} slotProps={{ htmlInput: { maxLength: 200 } }} />
        <TextField label={t('Detail')} value={detail} onChange={event => setDetail(event.target.value)} multiline minRows={2}
          slotProps={{ htmlInput: { maxLength: 2000 } }} />
        <TextField label={t('Due')} type="datetime-local" value={due} onChange={event => setDue(event.target.value)}
          error={tried && badDue} helperText={tried && badDue ? t('Enter a date between 2000 and 2100') : undefined}
          slotProps={{ inputLabel: { shrink: true }, htmlInput: { min: `${DATE_LIMITS.min}T00:00`, max: `${DATE_LIMITS.max}T23:59` } }} />
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose}>{t(stale || gone ? 'Close' : 'Cancel')}</Button>
        <Button type="submit" variant="contained" disabled={save.isPending || stale || gone}>{t('Save')}</Button>
      </DialogActions>
    </Dialog>
  )
}
