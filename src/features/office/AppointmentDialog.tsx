import { useState, type FormEvent } from 'react'
import { useTranslation } from 'react-i18next'
import dayjs from 'dayjs'
import { useQueryClient } from '@tanstack/react-query'
import Alert from '@mui/material/Alert'
import Button from '@mui/material/Button'
import Dialog from '@mui/material/Dialog'
import DialogActions from '@mui/material/DialogActions'
import DialogContent from '@mui/material/DialogContent'
import DialogTitle from '@mui/material/DialogTitle'
import MenuItem from '@mui/material/MenuItem'
import TextField from '@mui/material/TextField'
import { isoDate } from '@/lib/format'
import { successToast, toastApiError } from '@/lib/toast'
import { toMinutes, toTime } from '@/features/program/layout'
import {
  APPOINTMENT_KIND_NAMES, APPOINTMENT_KINDS, useAppointment, useAppointmentMutations, useReloadAppointment, type AppointmentKind,
  type OfficeAppointment,
} from './appointments'
import { DATE_LIMITS, inDateLimits, isGone, isStaleVersion, OFFICE_KEY } from './queries'

/** What the dialog opens on: an appointment to change, or a new one at a day and time. */
export type AppointmentTarget = { id: number } | { date?: string, startTime?: string }

/** Add, change or delete an office appointment (COM-CAL-001; calendar_edit). Stored in Malisiova only. */
export default function AppointmentDialog({ target, onClose }: { target: AppointmentTarget | null, onClose: () => void }) {
  if (!target) return null
  return 'id' in target
    ? <ExistingAppointment id={target.id} onClose={onClose} />
    : <AppointmentForm key="new" date={target.date} startTime={target.startTime} onClose={onClose} />
}

function ExistingAppointment({ id, onClose }: { id: number, onClose: () => void }) {
  const { t } = useTranslation()
  const appointment = useAppointment(id)
  const latest = useReloadAppointment()
  // A new round starts the form again from the stored appointment, after a stale save was reloaded.
  const [round, setRound] = useState(0)
  const [gone, setGone] = useState(false)
  const reload = async () => {
    try {
      await latest(id)
      setRound(value => value + 1)
    } catch (error) {
      if (isGone(error)) setGone(true)
      else toastApiError(error)
    }
  }
  if (appointment.data) {
    return <AppointmentForm key={round} appointment={appointment.data} gone={gone} onGone={() => setGone(true)} onReload={reload} onClose={onClose} />
  }
  return (
    <Dialog open onClose={onClose} fullWidth maxWidth="xs">
      <DialogContent><p className="mv-body-s">{t(appointment.isError ? 'The appointment could not be loaded' : 'Loading…')}</p></DialogContent>
      <DialogActions><Button onClick={onClose}>{t('Close')}</Button></DialogActions>
    </Dialog>
  )
}

function AppointmentForm({ appointment, date, startTime, gone = false, onGone, onReload, onClose }: {
  appointment?: OfficeAppointment, date?: string, startTime?: string, gone?: boolean, onGone?: () => void
  onReload?: () => Promise<void>, onClose: () => void
}) {
  const { t } = useTranslation()
  const queryClient = useQueryClient()
  const { save, remove } = useAppointmentMutations()
  const start = appointment ? dayjs(appointment.start) : null
  const end = appointment ? dayjs(appointment.end) : null
  const firstStart = startTime ?? '10:00'
  const [kind, setKind] = useState<AppointmentKind>(appointment?.kind ?? 'APPOINTMENT')
  const [title, setTitle] = useState(appointment?.title ?? '')
  const [day, setDay] = useState(start?.format('YYYY-MM-DD') ?? date ?? isoDate())
  const [from, setFrom] = useState(start?.format('HH:mm') ?? firstStart)
  const [to, setTo] = useState(end?.format('HH:mm') ?? toTime(Math.min(toMinutes(firstStart) + 60, 23 * 60 + 59)))
  const [place, setPlace] = useState(appointment?.place ?? '')
  const [notes, setNotes] = useState(appointment?.notes ?? '')
  const [tried, setTried] = useState(false)
  const [confirming, setConfirming] = useState(false)
  const [stale, setStale] = useState(false)
  const [reloading, setReloading] = useState(false)
  const badDay = !!day && !inDateLimits(day)
  const missingTitle = !title.trim()
  const badTimes = !day || !from || !to || toMinutes(to) <= toMinutes(from)

  const submit = async (event: FormEvent) => {
    event.preventDefault()
    setTried(true)
    if (missingTitle || badTimes || badDay || stale || gone) return
    try {
      await save.mutateAsync({
        id: appointment?.id,
        request: {
          kind, title: title.trim(), start: `${day}T${from}:00`, end: `${day}T${to}:00`,
          place: place.trim() || null, notes: notes.trim() || null,
          ...(appointment ? { version: appointment.version } : {}),
        },
      })
      successToast(t(appointment ? 'Appointment saved' : 'Appointment added'))
      onClose()
    } catch (error) {
      if (appointment && isStaleVersion(error)) {
        setStale(true)
        void queryClient.invalidateQueries({ queryKey: [OFFICE_KEY, 'calendar'] })
      } else if (appointment && isGone(error)) {
        onGone?.()
        void queryClient.invalidateQueries({ queryKey: [OFFICE_KEY, 'calendar'] })
      } else {
        toastApiError(error)
      }
    }
  }

  const reload = async () => {
    setReloading(true)
    await onReload?.()
    setReloading(false)
  }

  const deleteIt = async () => {
    try {
      await remove.mutateAsync(appointment!.id)
      successToast(t('Appointment deleted'))
      onClose()
    } catch (error) {
      toastApiError(error)
    }
  }

  return (
    <Dialog open onClose={onClose} fullWidth maxWidth="sm" slotProps={{ paper: { component: 'form', onSubmit: submit, noValidate: true } as object }}>
      <DialogTitle>{t(appointment ? 'Edit appointment' : 'New appointment')}</DialogTitle>
      <DialogContent sx={{ display: 'grid', gap: 2, pt: '8px !important' }}>
        {gone && <Alert severity="warning">{t('This appointment was deleted meanwhile.')}</Alert>}
        {stale && !gone && (
          <Alert severity="warning" action={<Button color="inherit" size="small" onClick={reload} disabled={reloading}>{t('Load the latest version')}</Button>}>
            {t('Someone else changed this appointment meanwhile, so your changes were not saved. Load the latest version, then make your changes again.')}
          </Alert>
        )}
        <TextField select label={t('Type')} value={kind} onChange={event => setKind(event.target.value as AppointmentKind)}>
          {APPOINTMENT_KINDS.map(value => <MenuItem key={value} value={value}>{t(APPOINTMENT_KIND_NAMES[value])}</MenuItem>)}
        </TextField>
        <TextField label={t('Title')} value={title} onChange={event => setTitle(event.target.value)} required autoFocus
          error={tried && missingTitle} helperText={tried && missingTitle ? t('Please fill in this field') : undefined}
          slotProps={{ htmlInput: { maxLength: 200 } }} />
        <div className="mv-form-row">
          <TextField label={t('Date')} type="date" value={day} onChange={event => setDay(event.target.value)} required
            error={tried && badDay} helperText={tried && badDay ? t('Enter a date between 2000 and 2100') : undefined}
            slotProps={{ inputLabel: { shrink: true }, htmlInput: { min: DATE_LIMITS.min, max: DATE_LIMITS.max } }} />
          <TextField label={t('From')} type="time" value={from} onChange={event => setFrom(event.target.value)} required
            slotProps={{ inputLabel: { shrink: true }, htmlInput: { step: 300 } }} />
          <TextField label={t('To')} type="time" value={to} onChange={event => setTo(event.target.value)} required
            error={tried && badTimes} helperText={tried && badTimes ? t('The end must be after the start') : undefined}
            slotProps={{ inputLabel: { shrink: true }, htmlInput: { step: 300 } }} />
        </div>
        <TextField label={t('Place')} value={place} onChange={event => setPlace(event.target.value)} slotProps={{ htmlInput: { maxLength: 200 } }} />
        <TextField label={t('Notes')} value={notes} onChange={event => setNotes(event.target.value)} multiline minRows={2}
          slotProps={{ htmlInput: { maxLength: 2000 } }} />
        {appointment?.createdBy && (
          <p className="mv-body-s">{t('Added by {name} on {date}', { name: appointment.createdBy.title, date: dayjs(appointment.createdAt).format('DD/MM/YYYY HH:mm') })}</p>
        )}
      </DialogContent>
      <DialogActions>
        {appointment && !gone && (
          confirming
            ? <>
                <span className="mv-body-s" role="alert" style={{ marginRight: 'auto', paddingLeft: 8 }}>{t('Delete this appointment?')}</span>
                <Button color="error" onClick={deleteIt} disabled={remove.isPending}>{t('Delete')}</Button>
                <Button onClick={() => setConfirming(false)}>{t('Keep')}</Button>
              </>
            : <Button color="error" onClick={() => setConfirming(true)} sx={{ mr: 'auto' }}>{t('Delete')}</Button>
        )}
        {!confirming && (
          <>
            <Button onClick={onClose}>{t(stale || gone ? 'Close' : 'Cancel')}</Button>
            <Button type="submit" variant="contained" disabled={save.isPending || stale || gone}>{t('Save')}</Button>
          </>
        )}
      </DialogActions>
    </Dialog>
  )
}
