import { useEffect, useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import Alert from '@mui/material/Alert'
import Button from '@mui/material/Button'
import Checkbox from '@mui/material/Checkbox'
import Dialog from '@mui/material/Dialog'
import DialogActions from '@mui/material/DialogActions'
import DialogContent from '@mui/material/DialogContent'
import DialogTitle from '@mui/material/DialogTitle'
import FormControlLabel from '@mui/material/FormControlLabel'
import MenuItem from '@mui/material/MenuItem'
import Table from '@mui/material/Table'
import TableBody from '@mui/material/TableBody'
import TableCell from '@mui/material/TableCell'
import TableHead from '@mui/material/TableHead'
import TableRow from '@mui/material/TableRow'
import TextField from '@mui/material/TextField'
import api, { apiErrorMessage } from '@/lib/api'
import { formatDate } from '@/lib/format'
import { useSession } from '@/lib/session'
import { successToast } from '@/lib/toast'
import type { components } from '@/api/v1'
import { useCurrentSchoolYear, useSchoolYears } from '@/features/organization/queries'
import { PROGRAM_KEY, useRooms, type RoomView } from './queries'
import { HOLIDAY_KIND_NAMES } from './texts'

type SettingsView = components['schemas']['ProgramSettingsView']
type ClosureView = components['schemas']['ClosureView']
type HolidayView = components['schemas']['NationalHolidayView']
type HolidayKind = components['schemas']['HolidayKind']
type ImpactView = components['schemas']['SettingsImpactView']

/** The time steps a center may choose. */
const GRIDS = [5, 10, 15, 30]

const SETTINGS = 'v1/program/settings'
const ROOMS = 'v1/program/rooms'
const CLOSURES = 'v1/program/closures'
const HOLIDAYS = 'v1/program/national-holidays'

/** A period as "from – to", or one day. */
const period = (from: string, to: string) => (from === to ? formatDate(from) : `${formatDate(from)} – ${formatDate(to)}`)

/** Runs a request, refreshes everything the program shows (sessions follow closures and holidays) and tells how it went. */
function useSave() {
  const { t } = useTranslation()
  const queryClient = useQueryClient()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const run = async (request: () => Promise<unknown>, message: string) => {
    setBusy(true)
    setError('')
    try {
      await request()
      await queryClient.invalidateQueries({ queryKey: [PROGRAM_KEY] })
      successToast(message)
      return true
    } catch (failure) {
      setError(apiErrorMessage(failure) || t('Something went wrong, please try again'))
      return false
    } finally {
      setBusy(false)
    }
  }
  return { busy, error, setError, run }
}

/**
 * What the program is built on at the active center (SCH-TT-001, SCH-ROOM-001, SCH-CLS-001): its time settings, rooms
 * and closures; and the national holidays shared by every center, kept up to date automatically and corrected by admin.
 */
export default function ProgramSetup() {
  const { t } = useTranslation()
  const { hasAuthority } = useSession()
  const canEdit = hasAuthority('program_edit')
  // Closures and holidays of this school year (default: the current one).
  const years = useSchoolYears()
  const current = useCurrentSchoolYear()
  const [picked, setYear] = useState<number | null>(null)
  const year = picked ?? current.data?.id ?? null
  // Wait for the current year, so the lists are not loaded twice.
  const ready = picked != null || !current.isLoading
  return (
    <section className="mv-page mv-changes mv-setup">
      <header className="mv-page__header">
        <div>
          <h1 className="mv-heading-l">{t('Program setup')}</h1>
          <p className="mv-body-s">{t('Program setup help')}</p>
        </div>
      </header>
      <Settings canEdit={canEdit} />
      <Rooms canEdit={canEdit} />
      {!!years.data?.length && (
        <TextField select label={t('School year')} value={year ?? ''} onChange={event => setYear(Number(event.target.value))}
          helperText={t('For the closed days and holidays below')} className="mv-setup__year">
          {[...years.data].sort((a, b) => b.startDate.localeCompare(a.startDate))
            .map(option => <MenuItem key={option.id} value={option.id}>{option.title}</MenuItem>)}
        </TextField>
      )}
      <Closures canEdit={canEdit} year={year} ready={ready} />
      <Holidays canEdit={hasAuthority('national_holidays_edit')} year={year} ready={ready} />
    </section>
  )
}

// ---- Time settings ----

const requestOf = ({ lessonMinutes, breakMinutes, dayStart, dayEnd, gridMinutes }: SettingsView) =>
  ({ lessonMinutes, breakMinutes, dayStart, dayEnd, gridMinutes })

function Settings({ canEdit }: { canEdit: boolean }) {
  const { t } = useTranslation()
  const save = useSave()
  const settings = useQuery({
    queryKey: [PROGRAM_KEY, 'settings'],
    queryFn: async () => (await api.get<SettingsView>(SETTINGS)).data,
  })
  // The edits, over the saved settings until saved or undone.
  const [edits, setForm] = useState<SettingsView | null>(null)
  const form = edits ?? settings.data
  const changed = !!edits && JSON.stringify(edits) !== JSON.stringify(settings.data)
  // The weekly lessons the edited settings would no longer fit, a moment after the last edit.
  const checkKey = canEdit && changed && edits ? JSON.stringify(requestOf(edits)) : ''
  const [impact, setImpact] = useState<{ key: string; lessons: ImpactView[] } | null>(null)
  useEffect(() => {
    if (!checkKey) return
    let live = true
    const timer = setTimeout(() => {
      api.post<ImpactView[]>(`${SETTINGS}/check`, JSON.parse(checkKey))
        .then(({ data }) => { if (live) setImpact({ key: checkKey, lessons: data }) })
        // An invalid combination is reported on saving.
        .catch(() => { if (live) setImpact({ key: checkKey, lessons: [] }) })
    }, 300)
    return () => { live = false; clearTimeout(timer) }
  }, [checkKey])
  const affected = checkKey && impact?.key === checkKey ? impact.lessons : []
  if (!form) return <p className="mv-body-s">{t('Loading…')}</p>
  const number = (key: 'lessonMinutes' | 'breakMinutes', label: string) => (
    <TextField type="number" label={label} value={form[key]} disabled={!canEdit}
      onChange={event => setForm({ ...form, [key]: Number(event.target.value) })} slotProps={{ htmlInput: { min: 0, step: 5 } }} />
  )
  const submit = async () => {
    if (await save.run(() => api.put(SETTINGS, requestOf(form)), t('The settings were saved'))) setForm(null)
  }
  return (
    <section aria-label={t('Time settings')}>
      <h2 className="mv-heading-s">{t('Time settings')}</h2>
      <p className="mv-body-s">{t('Time settings help')}</p>
      <div className="mv-setup__settings">
        {number('lessonMinutes', t('Lesson length (minutes)'))}
        {number('breakMinutes', t('Break between lessons (minutes)'))}
        <TextField type="time" label={t('Day starts')} value={form.dayStart} disabled={!canEdit}
          onChange={event => setForm({ ...form, dayStart: event.target.value })} />
        <TextField type="time" label={t('Day ends')} value={form.dayEnd} disabled={!canEdit}
          onChange={event => setForm({ ...form, dayEnd: event.target.value })} />
        <TextField select label={t('Time step (minutes)')} value={form.gridMinutes} disabled={!canEdit}
          helperText={t('Lessons start and end on this step')} onChange={event => setForm({ ...form, gridMinutes: Number(event.target.value) })}>
          {GRIDS.map(minutes => <MenuItem key={minutes} value={minutes}>{minutes}</MenuItem>)}
        </TextField>
      </div>
      <p className="mv-body-s">{t('Time zone: {zone}', { zone: form.timeZone })}</p>
      {affected.length > 0 && (
        <Alert severity="warning">
          {t('Lessons that would no longer fit')}
          <ul className="mv-setup__impact">
            {affected.map(lesson => (
              <li key={lesson.slotId}>
                <strong>{lesson.label}</strong>: {lesson.when}
                {' ('}{[lesson.offGrid && t('off the time step'), lesson.outsideDay && t('outside the day hours')].filter(Boolean).join(', ')}{')'}
              </li>
            ))}
          </ul>
        </Alert>
      )}
      {save.error && <Alert severity="error">{save.error}</Alert>}
      {canEdit && (
        <div className="mv-proposal__act">
          <Button variant="contained" onClick={() => void submit()} disabled={!changed || save.busy}>{t('Save')}</Button>
          {changed && <Button onClick={() => setForm(null)}>{t('Undo changes')}</Button>}
        </div>
      )}
    </section>
  )
}

// ---- Rooms ----

function Rooms({ canEdit }: { canEdit: boolean }) {
  const { t } = useTranslation()
  const rooms = useRooms(true)
  const [editing, setEditing] = useState<RoomView | 'new' | null>(null)
  const list = [...(rooms.data ?? [])].sort((a, b) => a.title.localeCompare(b.title))
  return (
    <section aria-label={t('Rooms')}>
      <div className="mv-setup__head">
        <h2 className="mv-heading-s">{t('Rooms')}</h2>
        {canEdit && <Button onClick={() => setEditing('new')}>{t('New room')}</Button>}
      </div>
      <p className="mv-body-s">{t('Rooms help')}</p>
      {rooms.isLoading ? <p className="mv-body-s">{t('Loading…')}</p> : !list.length ? <p className="mv-body-s">{t('No rooms')}</p> : (
        <Table size="small" className="mv-table">
          <TableHead><TableRow><TableCell>{t('Title')}</TableCell><TableCell>{t('Capacity')}</TableCell><TableCell>{t('Available for lessons')}</TableCell>{canEdit && <TableCell />}</TableRow></TableHead>
          <TableBody>
            {list.map(room => (
              <TableRow key={room.id}>
                <TableCell>{room.title}</TableCell>
                <TableCell>{room.capacity ?? '—'}</TableCell>
                <TableCell>{room.enabled ? t('Yes') : t('No')}</TableCell>
                {canEdit && <TableCell align="right"><Button size="small" onClick={() => setEditing(room)} aria-label={t('Edit {name}', { name: room.title })}>{t('Edit')}</Button></TableCell>}
              </TableRow>
            ))}
          </TableBody>
        </Table>
      )}
      {editing && <RoomDialog room={editing === 'new' ? null : editing} onClose={() => setEditing(null)} />}
    </section>
  )
}

function RoomDialog({ room, onClose }: { room: RoomView | null; onClose: () => void }) {
  const { t } = useTranslation()
  const save = useSave()
  const [title, setTitle] = useState(room?.title ?? '')
  const [capacity, setCapacity] = useState(room?.capacity == null ? '' : String(room.capacity))
  const [enabled, setEnabled] = useState(room?.enabled ?? true)
  const [confirm, setConfirm] = useState(false)
  const body = { title: title.trim(), capacity: capacity === '' ? null : Number(capacity), enabled }
  const submit = async () => {
    if (await save.run(() => (room ? api.put(`${ROOMS}/${room.id}`, body) : api.post(ROOMS, body)), t('The room was saved'))) onClose()
  }
  const remove = async () => {
    if (room && await save.run(() => api.delete(`${ROOMS}/${room.id}`), t('The room was deleted'))) onClose()
  }
  return (
    <Dialog open onClose={onClose} fullWidth maxWidth="xs" aria-labelledby="room-dialog-title">
      <DialogTitle id="room-dialog-title">{room ? t('Room {name}', { name: room.title }) : t('New room')}</DialogTitle>
      <DialogContent>
        <div className="mv-slot-form">
          <TextField label={t('Title')} value={title} onChange={event => setTitle(event.target.value)} required autoFocus slotProps={{ htmlInput: { maxLength: 100 } }} />
          <TextField type="number" label={t('Capacity')} value={capacity} onChange={event => setCapacity(event.target.value)}
            helperText={t('Capacity help')} slotProps={{ htmlInput: { min: 1 } }} />
          <FormControlLabel control={<Checkbox checked={enabled} onChange={event => setEnabled(event.target.checked)} />} label={t('Available for lessons')} />
          {save.error && <Alert severity="error">{save.error}</Alert>}
        </div>
      </DialogContent>
      <DialogActions>
        {room && (confirm
          ? <Button color="error" onClick={() => void remove()} disabled={save.busy}>{t('Delete for good')}</Button>
          : <Button color="error" onClick={() => setConfirm(true)}>{t('Delete')}</Button>)}
        <span className="mv-grow" />
        <Button onClick={onClose}>{t('Close')}</Button>
        <Button variant="contained" onClick={() => void submit()} disabled={!body.title || save.busy}>{t('Save')}</Button>
      </DialogActions>
    </Dialog>
  )
}

// ---- Closures ----

function Closures({ canEdit, year, ready }: { canEdit: boolean; year: number | null; ready: boolean }) {
  const { t } = useTranslation()
  const closures = useQuery({
    queryKey: [PROGRAM_KEY, 'closures', year],
    queryFn: async () => (await api.get<ClosureView[]>(CLOSURES, { params: year ? { schoolYear: year } : {} })).data,
    enabled: ready,
  })
  const [editing, setEditing] = useState<ClosureView | 'new' | null>(null)
  const list = [...(closures.data ?? [])].sort((a, b) => a.fromDate.localeCompare(b.fromDate))
  return (
    <section aria-label={t('Closures')}>
      <div className="mv-setup__head">
        <h2 className="mv-heading-s">{t('Closures')}</h2>
        {canEdit && <Button onClick={() => setEditing('new')}>{t('New closure')}</Button>}
      </div>
      <p className="mv-body-s">{t('Closures help')}</p>
      {!ready || closures.isLoading ? <p className="mv-body-s">{t('Loading…')}</p> : !list.length ? <p className="mv-body-s">{t('No closures')}</p> : (
        <Table size="small" className="mv-table">
          <TableHead><TableRow><TableCell>{t('Title')}</TableCell><TableCell>{t('Days')}</TableCell>{canEdit && <TableCell />}</TableRow></TableHead>
          <TableBody>
            {list.map(closure => (
              <TableRow key={closure.id}>
                <TableCell>{closure.title}</TableCell>
                <TableCell>{period(closure.fromDate, closure.toDate)}</TableCell>
                {canEdit && <TableCell align="right"><Button size="small" onClick={() => setEditing(closure)} aria-label={t('Edit {name}', { name: closure.title })}>{t('Edit')}</Button></TableCell>}
              </TableRow>
            ))}
          </TableBody>
        </Table>
      )}
      {editing && <ClosureDialog closure={editing === 'new' ? null : editing} onClose={() => setEditing(null)} />}
    </section>
  )
}

function ClosureDialog({ closure, onClose }: { closure: ClosureView | null; onClose: () => void }) {
  const { t } = useTranslation()
  const save = useSave()
  const [title, setTitle] = useState(closure?.title ?? '')
  const [fromDate, setFromDate] = useState(closure?.fromDate ?? '')
  const [toDate, setToDate] = useState(closure?.toDate ?? '')
  const [confirm, setConfirm] = useState(false)
  const body = { title: title.trim(), fromDate, toDate: toDate || fromDate }
  const ready = !!body.title && !!fromDate && body.toDate >= fromDate
  const submit = async () => {
    if (await save.run(() => (closure ? api.put(`${CLOSURES}/${closure.id}`, body) : api.post(CLOSURES, body)), t('The closure was saved'))) onClose()
  }
  const remove = async () => {
    if (closure && await save.run(() => api.delete(`${CLOSURES}/${closure.id}`), t('The closure was deleted'))) onClose()
  }
  return (
    <Dialog open onClose={onClose} fullWidth maxWidth="xs" aria-labelledby="closure-dialog-title">
      <DialogTitle id="closure-dialog-title">{closure ? t('Closure {name}', { name: closure.title }) : t('New closure')}</DialogTitle>
      <DialogContent>
        <div className="mv-slot-form">
          <TextField label={t('Title')} value={title} onChange={event => setTitle(event.target.value)} required autoFocus slotProps={{ htmlInput: { maxLength: 100 } }} />
          <TextField type="date" label={t('From')} value={fromDate} onChange={event => setFromDate(event.target.value)} required slotProps={{ inputLabel: { shrink: true } }} />
          <TextField type="date" label={t('To')} value={toDate} onChange={event => setToDate(event.target.value)} helperText={t('Empty: one day')}
            slotProps={{ inputLabel: { shrink: true }, htmlInput: { min: fromDate || undefined } }} />
          <p className="mv-body-s">{t('Closure effect')}</p>
          {save.error && <Alert severity="error">{save.error}</Alert>}
        </div>
      </DialogContent>
      <DialogActions>
        {closure && (confirm
          ? <Button color="error" onClick={() => void remove()} disabled={save.busy}>{t('Delete for good')}</Button>
          : <Button color="error" onClick={() => setConfirm(true)}>{t('Delete')}</Button>)}
        <span className="mv-grow" />
        <Button onClick={onClose}>{t('Close')}</Button>
        <Button variant="contained" onClick={() => void submit()} disabled={!ready || save.busy}>{t('Save')}</Button>
      </DialogActions>
    </Dialog>
  )
}

// ---- National holidays ----

function Holidays({ canEdit, year, ready }: { canEdit: boolean; year: number | null; ready: boolean }) {
  const { t } = useTranslation()
  const save = useSave()
  const holidays = useQuery({
    queryKey: [PROGRAM_KEY, 'national-holidays', year],
    queryFn: async () => (await api.get<HolidayView[]>(HOLIDAYS, { params: year ? { schoolYear: year } : {} })).data,
    enabled: ready,
  })
  const [editing, setEditing] = useState<HolidayView | 'new' | null>(null)
  const list = [...(holidays.data ?? [])].sort((a, b) => a.fromDate.localeCompare(b.fromDate))
  return (
    <section aria-label={t('National holidays')}>
      <div className="mv-setup__head">
        <h2 className="mv-heading-s">{t('National holidays')}</h2>
        {canEdit && (
          <>
            <Button onClick={() => void save.run(() => api.post(HOLIDAYS + '/fill'), t('The holiday list is up to date'))} disabled={save.busy}>
              {t('Add missing holidays')}
            </Button>
            <Button onClick={() => setEditing('new')}>{t('New holiday')}</Button>
          </>
        )}
      </div>
      <p className="mv-body-s">{canEdit ? t('National holidays help admin') : t('National holidays help')}</p>
      {save.error && <Alert severity="error">{save.error}</Alert>}
      {!ready || holidays.isLoading ? <p className="mv-body-s">{t('Loading…')}</p> : !list.length ? <p className="mv-body-s">{t('No holidays')}</p> : (
        <Table size="small" className="mv-table">
          <TableHead><TableRow><TableCell>{t('Title')}</TableCell><TableCell>{t('Days')}</TableCell><TableCell>{t('Kind')}</TableCell><TableCell>{t('Source')}</TableCell>{canEdit && <TableCell />}</TableRow></TableHead>
          <TableBody>
            {list.map(holiday => (
              <TableRow key={holiday.id} className={holiday.enabled ? undefined : 'mv-setup__off'}>
                <TableCell>{holiday.title}{!holiday.enabled && ` (${t('not in force')})`}</TableCell>
                <TableCell>{period(holiday.fromDate, holiday.toDate)}</TableCell>
                <TableCell>{t(HOLIDAY_KIND_NAMES[holiday.kind])}</TableCell>
                <TableCell>{holiday.generated ? t('Automatic') : t('Added by hand')}</TableCell>
                {canEdit && <TableCell align="right"><Button size="small" onClick={() => setEditing(holiday)} aria-label={t('Edit {name}', { name: holiday.title })}>{t('Edit')}</Button></TableCell>}
              </TableRow>
            ))}
          </TableBody>
        </Table>
      )}
      {editing && <HolidayDialog holiday={editing === 'new' ? null : editing} onClose={() => setEditing(null)} />}
    </section>
  )
}

function HolidayDialog({ holiday, onClose }: { holiday: HolidayView | null; onClose: () => void }) {
  const { t } = useTranslation()
  const save = useSave()
  const [title, setTitle] = useState(holiday?.title ?? '')
  const [fromDate, setFromDate] = useState(holiday?.fromDate ?? '')
  const [toDate, setToDate] = useState(holiday?.toDate ?? '')
  const [kind, setKind] = useState<HolidayKind>(holiday?.kind ?? 'PUBLIC_HOLIDAY')
  const [enabled, setEnabled] = useState(holiday?.enabled ?? true)
  const [confirm, setConfirm] = useState(false)
  const body = { title: title.trim(), fromDate, toDate: toDate || fromDate, kind, enabled }
  const ready = !!body.title && !!fromDate && body.toDate >= fromDate
  const submit = async () => {
    if (await save.run(() => (holiday ? api.put(`${HOLIDAYS}/${holiday.id}`, body) : api.post(HOLIDAYS, body)), t('The holiday was saved'))) onClose()
  }
  const remove = async () => {
    if (holiday && await save.run(() => api.delete(`${HOLIDAYS}/${holiday.id}`), t('The holiday was deleted'))) onClose()
  }
  return (
    <Dialog open onClose={onClose} fullWidth maxWidth="xs" aria-labelledby="holiday-dialog-title">
      <DialogTitle id="holiday-dialog-title">{holiday ? t('Holiday {name}', { name: holiday.title }) : t('New holiday')}</DialogTitle>
      <DialogContent>
        <div className="mv-slot-form">
          <TextField label={t('Title')} value={title} onChange={event => setTitle(event.target.value)} required autoFocus slotProps={{ htmlInput: { maxLength: 100 } }} />
          <TextField type="date" label={t('From')} value={fromDate} onChange={event => setFromDate(event.target.value)} required slotProps={{ inputLabel: { shrink: true } }} />
          <TextField type="date" label={t('To')} value={toDate} onChange={event => setToDate(event.target.value)} helperText={t('Empty: one day')}
            slotProps={{ inputLabel: { shrink: true }, htmlInput: { min: fromDate || undefined } }} />
          <TextField select label={t('Kind')} value={kind} onChange={event => setKind(event.target.value as HolidayKind)}>
            {(Object.keys(HOLIDAY_KIND_NAMES) as HolidayKind[]).map(value => <MenuItem key={value} value={value}>{t(HOLIDAY_KIND_NAMES[value])}</MenuItem>)}
          </TextField>
          <FormControlLabel control={<Checkbox checked={enabled} onChange={event => setEnabled(event.target.checked)} />} label={t('In force')} />
          <p className="mv-body-s">{t('Holiday effect')}</p>
          {save.error && <Alert severity="error">{save.error}</Alert>}
        </div>
      </DialogContent>
      <DialogActions>
        {holiday && !holiday.generated && (confirm
          ? <Button color="error" onClick={() => void remove()} disabled={save.busy}>{t('Delete for good')}</Button>
          : <Button color="error" onClick={() => setConfirm(true)}>{t('Delete')}</Button>)}
        <span className="mv-grow" />
        <Button onClick={onClose}>{t('Close')}</Button>
        <Button variant="contained" onClick={() => void submit()} disabled={!ready || save.busy}>{t('Save')}</Button>
      </DialogActions>
    </Dialog>
  )
}
