import { useEffect, useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import type { AxiosError } from 'axios'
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
import { formatDate, isoDate } from '@/lib/format'
import { useSession } from '@/lib/session'
import { successToast } from '@/lib/toast'
import type { components } from '@/api/v1'
import { useCurrentSchoolYear, useSchoolYears } from '@/features/organization/queries'
import { PROGRAM_KEY, useHourSets, useRooms, type HourSetView, type HourTimingImpactView, type HourTimingRequest, type HourTimingResult, type HourTimingView, type LessonHourView, type RoomView } from './queries'
import { DAY_NAMES, DAYS, HOLIDAY_KIND_NAMES, HOUR_WARNING_NAMES } from './texts'
import { breakBefore, timingOn, toMinutes, toTime } from './layout'
import { ordinal } from './hours'
import Violations from './Violations'
import { OPERATION_NAMES } from './texts'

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
      <Hours canEdit={canEdit} firstDay={current.data?.startDate} />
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
  // With numbered hours the breaks follow from them (item 159): the break setting is shown, not changed.
  const hourSets = useHourSets()
  const byHours = (hourSets.data ?? []).some(set => set.enabled)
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
  const number = (key: 'lessonMinutes' | 'breakMinutes', label: string, extra: object = {}) => (
    <TextField type="number" label={label} value={form[key]} disabled={!canEdit} {...extra}
      onChange={event => setForm({ ...form, [key]: Number(event.target.value) })} slotProps={{ htmlInput: { min: 0, step: 5 } }} />
  )
  const submit = async () => {
    if (await save.run(() => api.put(SETTINGS, requestOf(form)), t('The settings were saved'))) setForm(null)
  }
  return (
    <section aria-label={t('Free-time settings')}>
      <h2 className="mv-heading-s">{t('Free-time settings')}</h2>
      <p className="mv-body-s">{t('Time settings help')}</p>
      <div className="mv-setup__settings">
        {number('lessonMinutes', t('Lesson length (minutes)'))}
        {number('breakMinutes', t('Break between lessons (minutes)'), byHours
          ? { disabled: true, helperText: t('The breaks follow from the lesson hours') } : {})}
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

// ---- Numbered hours ----

const HOUR_SETS = 'v1/program/hour-sets'

/** An hour being edited; numbered by its place in the list. */
type HourRow = { startTime: string; endTime: string; warnings?: string[] | null }

/** Hours as the API takes them: numbered 1..N in order, without the warnings. */
const numbered = (rows: HourRow[]) => rows.map((row, index) => ({ number: index + 1, startTime: row.startTime, endTime: row.endTime }))

/** The version a set shows: the one in force today, else the next one, else the last. */
const shownTiming = (set: HourSetView, today: string) =>
  timingOn(set.timings, today) ?? set.timings.find(timing => timing.validFrom > today) ?? set.timings.at(-1)

/** Weekdays in order, by name; a dash when none. */
const dayList = (days: string[], t: (key: string) => string) =>
  DAYS.filter(day => days.includes(day)).map(day => t(DAY_NAMES[day])).join(', ') || '—'

/**
 * The center's numbered hours (SCH-TT-002): sets such as afternoon and morning hours, each with its weekdays and its
 * hours 1η..Nη in the version in force. New hours from a later date move the lessons by them (slice H3); a correction in
 * place is for hours no published lesson takes yet.
 */
function Hours({ canEdit, firstDay }: { canEdit: boolean; firstDay?: string }) {
  const { t } = useTranslation()
  const sets = useHourSets()
  const [editing, setEditing] = useState<{ set: HourSetView | null; generated?: HourRow[] } | null>(null)
  const [correcting, setCorrecting] = useState<{ set: HourSetView; timing: HourTimingView } | null>(null)
  const [changing, setChanging] = useState<{ set: HourSetView; timing: HourTimingView } | null>(null)
  const [error, setError] = useState('')
  /** A new set whose hours start from the free-time settings. */
  const generate = async () => {
    setError('')
    try {
      setEditing({ set: null, generated: await generatedHours() })
    } catch (failure) {
      setError(apiErrorMessage(failure) || t('Something went wrong, please try again'))
    }
  }
  const today = isoDate()
  const list = [...(sets.data ?? [])].sort((a, b) => a.sortOrder - b.sortOrder || a.name.localeCompare(b.name))
  return (
    <section aria-label={t('Lesson hours')}>
      <div className="mv-setup__head">
        <h2 className="mv-heading-s">{t('Lesson hours')}</h2>
        {canEdit && sets.isSuccess && !list.length && (
          <Button onClick={() => void generate()}>{t('Create from the free times')}</Button>
        )}
        {canEdit && <Button onClick={() => setEditing({ set: null })}>{t('New set of hours')}</Button>}
      </div>
      <p className="mv-body-s">{t('Lesson hours help')}</p>
      {error && <Alert severity="error">{error}</Alert>}
      {sets.isLoading ? <p className="mv-body-s">{t('Loading…')}</p> : !list.length ? <p className="mv-body-s">{t('No lesson hours')}</p> : list.map(set => {
        const timing = shownTiming(set, today)
        return (
          <div key={set.id} className={set.enabled ? 'mv-setup__hours' : 'mv-setup__hours mv-setup__off'} role="group" aria-label={set.name}>
            <div className="mv-setup__head">
              <h3 className="mv-setup__set">{set.name}{!set.enabled && ` (${t('not in force')})`}</h3>
              {canEdit && <Button size="small" onClick={() => setEditing({ set })} aria-label={t('Edit {name}', { name: set.name })}>{t('Edit')}</Button>}
              {canEdit && timing && (
                <Button size="small" onClick={() => setCorrecting({ set, timing })} aria-label={t('Correct the hours of {name}', { name: set.name })}>
                  {t('Correct the hours')}
                </Button>
              )}
              {canEdit && timing && (
                <Button size="small" onClick={() => setChanging({ set, timing })} aria-label={t('New hours of {name}', { name: set.name })}>
                  {t('New hours from…')}
                </Button>
              )}
            </div>
            <p className="mv-body-s">
              {t('Default days')}: {dayList(set.defaultDays, t)}
              {timing && <>{' · '}{t('In force from {date}', { date: formatDate(timing.validFrom) })}{timing.validTo && ` ${t('until {date}', { date: formatDate(timing.validTo) })}`}</>}
              {timing?.note && ` · ${timing.note}`}
            </p>
            {timing && <HourTable hours={timing.hours} />}
          </div>
        )
      })}
      {editing && (
        <HourSetDialog set={editing.set} generated={editing.generated} firstDay={firstDay ?? today} onClose={() => setEditing(null)}
          onStale={message => { setEditing(null); setError(message) }} />
      )}
      {correcting && <HourTimingDialog set={correcting.set} timing={correcting.timing} onClose={() => setCorrecting(null)} />}
      {changing && <NewHoursDialog set={changing.set} timing={changing.timing} onClose={() => setChanging(null)} />}
    </section>
  )
}

/** Hours 1η..Nη with their times, the break before each and the API's warnings. */
function HourTable({ hours }: { hours: LessonHourView[] }) {
  const { t } = useTranslation()
  const sorted = [...hours].sort((a, b) => a.number - b.number)
  return (
    <Table size="small" className="mv-table">
      <TableHead><TableRow><TableCell>{t('Hour')}</TableCell><TableCell>{t('Start')}</TableCell><TableCell>{t('End')}</TableCell><TableCell>{t('Break before')}</TableCell><TableCell /></TableRow></TableHead>
      <TableBody>
        {sorted.map((hour, index) => {
          const pause = breakBefore(sorted, index)
          return (
            <TableRow key={hour.number}>
              <TableCell>{ordinal(hour.number)}</TableCell>
              <TableCell>{hour.startTime}</TableCell>
              <TableCell>{hour.endTime}</TableCell>
              <TableCell>{pause == null ? '—' : t('{minutes} min', { minutes: pause })}</TableCell>
              <TableCell>
                {(hour.warnings ?? []).map(code => (
                  <span key={code} className="mv-status mv-status--warning">{t(HOUR_WARNING_NAMES[code] ?? code)}</span>
                ))}
              </TableCell>
            </TableRow>
          )
        })}
      </TableBody>
    </Table>
  )
}

/** Edits hours 1η..Nη: start and end of each, the break before it worked out; a new hour follows the last one. */
function HourRows({ rows, onChange }: { rows: HourRow[]; onChange: (rows: HourRow[]) => void }) {
  const { t } = useTranslation()
  const set = (index: number, key: 'startTime' | 'endTime', value: string) =>
    onChange(rows.map((row, place) => (place === index ? { startTime: row.startTime, endTime: row.endTime, [key]: value } : row)))
  const add = () => {
    const last = rows.at(-1)
    const previous = rows.at(-2)
    // The last hour must have both times, with its start before its end, for the next one to follow it.
    if (last && !(last.startTime && last.endTime && last.startTime < last.endTime)) return
    // Same length and break as the hour before, else 45 minutes after a 10-minute break.
    const length = last ? toMinutes(last.endTime) - toMinutes(last.startTime) : 45
    const pause = last && previous?.endTime ? Math.max(0, toMinutes(last.startTime) - toMinutes(previous.endTime)) : 10
    const start = last ? toMinutes(last.endTime) + pause : 15 * 60
    if (start + length >= 24 * 60) return
    onChange([...rows, { startTime: toTime(start), endTime: toTime(start + length) }])
  }
  return (
    <>
      <Table size="small" className="mv-table">
        <TableHead><TableRow><TableCell>{t('Hour')}</TableCell><TableCell>{t('Start')}</TableCell><TableCell>{t('End')}</TableCell><TableCell>{t('Break before')}</TableCell><TableCell /></TableRow></TableHead>
        <TableBody>
          {rows.map((row, index) => {
            const pause = index > 0 && rows[index - 1].endTime && row.startTime ? toMinutes(row.startTime) - toMinutes(rows[index - 1].endTime) : null
            const name = ordinal(index + 1)
            return (
              <TableRow key={index}>
                <TableCell>{name}</TableCell>
                <TableCell>
                  <TextField type="time" size="small" value={row.startTime} onChange={event => set(index, 'startTime', event.target.value)}
                    slotProps={{ htmlInput: { step: 300, 'aria-label': t('Start of the {hour} hour', { hour: name }) } }} />
                </TableCell>
                <TableCell>
                  <TextField type="time" size="small" value={row.endTime} onChange={event => set(index, 'endTime', event.target.value)}
                    slotProps={{ htmlInput: { step: 300, 'aria-label': t('End of the {hour} hour', { hour: name }) } }} />
                </TableCell>
                <TableCell>{pause == null ? '—' : t('{minutes} min', { minutes: pause })}</TableCell>
                <TableCell align="right">
                  {index === rows.length - 1 && (
                    <Button size="small" onClick={() => onChange(rows.slice(0, -1))} aria-label={t('Remove {name}', { name })}>{t('Remove')}</Button>
                  )}
                </TableCell>
              </TableRow>
            )
          })}
        </TableBody>
      </Table>
      <Button size="small" onClick={add}>{t('Add an hour')}</Button>
    </>
  )
}

/** Hours worked out from the center's free-time settings (lesson length plus break from the day's start), not saved. */
const generatedHours = async () => (await api.post<HourTimingRequest>(`${HOUR_SETS}/generate-preview`)).data.hours

/** Whether every hour has a start before its end. */
const complete = (rows: HourRow[]) => rows.length > 0 && rows.every(row => row.startTime && row.endTime && row.startTime < row.endTime)

/** Adds a set with its first hours, or changes a set's name, weekdays and whether it is in force. */
function HourSetDialog({ set, generated, firstDay, onClose, onStale }: {
  set: HourSetView | null; generated?: HourRow[]; firstDay: string; onClose: () => void; onStale: (message: string) => void
}) {
  const { t } = useTranslation()
  const queryClient = useQueryClient()
  const save = useSave()
  const [name, setName] = useState(set?.name ?? '')
  const [days, setDays] = useState<string[]>(set?.defaultDays ?? [])
  const [enabled, setEnabled] = useState(set?.enabled ?? true)
  const [validFrom, setValidFrom] = useState(firstDay)
  const [note, setNote] = useState('')
  const [rows, setRows] = useState<HourRow[]>(generated ?? [])
  const fill = async () => {
    save.setError('')
    try {
      setRows(await generatedHours())
    } catch (failure) {
      save.setError(apiErrorMessage(failure) || t('Something went wrong, please try again'))
    }
  }
  const toggle = (day: string, on: boolean) => setDays(on ? [...days, day] : days.filter(other => other !== day))
  const defaultDays = DAYS.filter(day => days.includes(day))
  const ready = !!name.trim() && (!!set || (!!validFrom && complete(rows)))
  const submit = async () => {
    const body = set
      ? { name: name.trim(), defaultDays, sortOrder: set.sortOrder, enabled, version: set.version }
      : { name: name.trim(), defaultDays, enabled, firstTiming: { validFrom, note: note.trim() || null, hours: numbered(rows) } }
    let stale = ''
    const request = () => (set ? api.put(`${HOUR_SETS}/${set.id}`, body) : api.post(HOUR_SETS, body)).catch((failure: unknown) => {
      if (set && (failure as AxiosError).response?.status === 409) stale = apiErrorMessage(failure) || t('Something went wrong, please try again')
      throw failure
    })
    if (await save.run(request, t('The hours were saved'))) onClose()
    // Changed meanwhile (409): close, show why and read the sets again, so the set is opened from its current state.
    else if (stale) {
      onStale(stale)
      void queryClient.invalidateQueries({ queryKey: [PROGRAM_KEY, 'hour-sets'] })
    }
  }
  return (
    <Dialog open onClose={onClose} fullWidth maxWidth={set ? 'xs' : 'sm'} aria-labelledby="hour-set-dialog-title">
      <DialogTitle id="hour-set-dialog-title">{set ? t('Hours {name}', { name: set.name }) : t('New set of hours')}</DialogTitle>
      <DialogContent>
        <div className="mv-slot-form">
          <TextField label={t('Name')} value={name} onChange={event => setName(event.target.value)} required autoFocus
            helperText={t('Hour set name help')} slotProps={{ htmlInput: { maxLength: 60 } }} />
          <div role="group" aria-label={t('Default days')}>
            <p className="mv-body-s">{t('Default days help')}</p>
            {DAYS.map(day => (
              <FormControlLabel key={day} label={t(DAY_NAMES[day])}
                control={<Checkbox checked={days.includes(day)} onChange={event => toggle(day, event.target.checked)} />} />
            ))}
          </div>
          <FormControlLabel control={<Checkbox checked={enabled} onChange={event => setEnabled(event.target.checked)} />} label={t('In force')} />
          {!set && (
            <>
              <TextField type="date" label={t('In force from')} value={validFrom} onChange={event => setValidFrom(event.target.value)} required
                slotProps={{ inputLabel: { shrink: true } }} />
              <TextField label={t('Note (optional)')} value={note} onChange={event => setNote(event.target.value)} slotProps={{ htmlInput: { maxLength: 200 } }} />
              <div className="mv-setup__head">
                <span className="mv-body-s">{t('Hours of the set')}</span>
                <Button size="small" onClick={() => void fill()}>{t('Create from the free times')}</Button>
              </div>
              <HourRows rows={rows} onChange={setRows} />
            </>
          )}
          {save.error && <Alert severity="error">{save.error}</Alert>}
        </div>
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose}>{t('Close')}</Button>
        <Button variant="contained" onClick={() => void submit()} disabled={!ready || save.busy}>{t('Save')}</Button>
      </DialogActions>
    </Dialog>
  )
}

/** Corrects a version of a set's hours in place, while no published lesson takes them (none moves). */
function HourTimingDialog({ set, timing, onClose }: { set: HourSetView; timing: HourTimingView; onClose: () => void }) {
  const { t } = useTranslation()
  const save = useSave()
  const [validFrom, setValidFrom] = useState(timing.validFrom)
  const [note, setNote] = useState(timing.note ?? '')
  const [rows, setRows] = useState<HourRow[]>(timing.hours)
  const ready = !!validFrom && complete(rows)
  const submit = async () => {
    const body = { validFrom, note: note.trim() || null, hours: numbered(rows) }
    if (await save.run(() => api.put(`${HOUR_SETS}/${set.id}/timings/${timing.id}`, body), t('The hours were saved'))) onClose()
  }
  return (
    <Dialog open onClose={onClose} fullWidth maxWidth="sm" aria-labelledby="hour-timing-dialog-title">
      <DialogTitle id="hour-timing-dialog-title">{t('Correct the hours of {name}', { name: set.name })}</DialogTitle>
      <DialogContent>
        <div className="mv-slot-form">
          <p className="mv-body-s">{t('Correct the hours help')}</p>
          <TextField type="date" label={t('In force from')} value={validFrom} onChange={event => setValidFrom(event.target.value)} required
            slotProps={{ inputLabel: { shrink: true } }} />
          <TextField label={t('Note (optional)')} value={note} onChange={event => setNote(event.target.value)} slotProps={{ htmlInput: { maxLength: 200 } }} />
          <HourRows rows={rows} onChange={setRows} />
          {save.error && <Alert severity="error">{save.error}</Alert>}
        </div>
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose}>{t('Close')}</Button>
        <Button variant="contained" onClick={() => void submit()} disabled={!ready || save.busy}>{t('Save')}</Button>
      </DialogActions>
    </Dialog>
  )
}

/** The day after a date (YYYY-MM-DD). */
const nextDay = (date: string) => {
  const day = new Date(`${date}T12:00:00`)
  day.setDate(day.getDate() + 1)
  return isoDate(day)
}

/**
 * New hours of a set from a later date (SCH-TT-002, slice H3): lessons by these hours follow from that date, in a
 * program change per published school year (undone from the history until that date), draft years just read them, and
 * open proposals whose times move are asked again. What it would do is checked as the hours are typed.
 */
function NewHoursDialog({ set, timing, onClose }: { set: HourSetView; timing: HourTimingView; onClose: () => void }) {
  const { t } = useTranslation()
  const queryClient = useQueryClient()
  const tomorrow = nextDay(isoDate())
  const [validFrom, setValidFrom] = useState(tomorrow)
  const [note, setNote] = useState('')
  const [reason, setReason] = useState('')
  const [overrideReason, setOverrideReason] = useState('')
  const [notify, setNotify] = useState(true)
  const [rows, setRows] = useState<HourRow[]>(timing.hours)
  const [impact, setImpact] = useState<HourTimingImpactView | null>(null)
  const [refused, setRefused] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const ready = validFrom >= tomorrow && complete(rows)
  const checkKey = ready ? JSON.stringify({ validFrom, hours: numbered(rows) }) : ''

  useEffect(() => {
    if (!checkKey) return
    let current = true
    const timer = setTimeout(() => {
      api.post<HourTimingImpactView>(`${HOUR_SETS}/${set.id}/timings/check`, JSON.parse(checkKey))
        .then(response => { if (current) { setImpact(response.data); setRefused('') } })
        .catch(failure => {
          if (!current) return
          setImpact(null)
          setRefused(apiErrorMessage(failure) || t('Something went wrong, please try again'))
        })
    }, 400)
    return () => { current = false; clearTimeout(timer) }
  }, [checkKey, set.id, t])

  const shown = checkKey ? impact : null
  const hard = !!shown?.hasHard
  const save = async () => {
    setBusy(true)
    setError('')
    try {
      const { data } = await api.post<HourTimingResult>(`${HOUR_SETS}/${set.id}/timings`, {
        validFrom, note: note.trim() || null, hours: numbered(rows), reason: reason.trim() || null,
        overrideReason: overrideReason.trim() || null, notifyPeople: notify,
      })
      await queryClient.invalidateQueries({ queryKey: [PROGRAM_KEY] })
      successToast(t('The new hours were saved; changes: {count}', { count: data.changes.length }))
      onClose()
    } catch (failure) {
      setError(apiErrorMessage(failure) || t('Something went wrong, please try again'))
    } finally {
      setBusy(false)
    }
  }

  return (
    <Dialog open onClose={onClose} fullWidth maxWidth="md" aria-labelledby="new-hours-dialog-title">
      <DialogTitle id="new-hours-dialog-title">{t('New hours of {name}', { name: set.name })}</DialogTitle>
      <DialogContent>
        <div className="mv-slot-form">
          <p className="mv-body-s">{t('New hours help')}</p>
          <TextField type="date" label={t('In force from')} value={validFrom} onChange={event => setValidFrom(event.target.value)} required
            slotProps={{ inputLabel: { shrink: true }, htmlInput: { min: tomorrow } }}
            helperText={validFrom < tomorrow ? t('From tomorrow on') : undefined} error={validFrom < tomorrow} />
          <TextField label={t('Note (optional)')} value={note} onChange={event => setNote(event.target.value)} slotProps={{ htmlInput: { maxLength: 200 } }} />
          <HourRows rows={rows} onChange={setRows} />
          <TextField label={t('Reason (optional)')} value={reason} onChange={event => setReason(event.target.value)}
            helperText={t('Shown in the history and to those told')} slotProps={{ htmlInput: { maxLength: 1000 } }} />
          {refused && <Alert severity="warning">{refused}</Alert>}
          {shown && (
            <section aria-label={t('What changes')}>
              {!shown.years.length && !shown.proposalsAffected.length && <p className="mv-body-s">{t('No lesson moves')}</p>}
              {shown.years.map(year => (
                <div key={year.schoolYear.id}>
                  <h3 className="mv-heading-s">
                    {year.schoolYear.title} · {year.published ? t('Published: a change, those affected are told') : t('Draft: it just reads the new hours')}
                  </h3>
                  <ul className="mv-change__steps">
                    {year.operations.map(step => (
                      <li key={step.position}><strong>{t(OPERATION_NAMES[step.type] ?? step.type)}</strong> · {step.label}: {step.before} → {step.after}</li>
                    ))}
                  </ul>
                  {year.stepCount > year.operations.length && (
                    <p className="mv-body-s">{t('And {count} more steps', { count: year.stepCount - year.operations.length })}</p>
                  )}
                  <Violations violations={year.violations} />
                </div>
              ))}
              {shown.proposalsAffected.length > 0 && (
                <div>
                  <h3 className="mv-heading-s">{t('Open proposals asked again')}</h3>
                  <ul className="mv-change__steps">
                    {shown.proposalsAffected.map(proposal => (
                      <li key={proposal.changeId}>
                        #{proposal.changeId} {proposal.title}: {proposal.steps.map(step => `${step.label} ${step.timesChanged ?? ''}`).join('; ')}
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </section>
          )}
          {hard && (
            <TextField required multiline minRows={2} label={t('Why apply it despite the conflicts')} value={overrideReason}
              onChange={event => setOverrideReason(event.target.value)} slotProps={{ htmlInput: { maxLength: 1000 } }} />
          )}
          <FormControlLabel control={<Checkbox checked={notify} onChange={event => setNotify(event.target.checked)} />} label={t('Tell those affected')} />
          {error && <Alert severity="error">{error}</Alert>}
        </div>
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose}>{t('Close')}</Button>
        <Button variant="contained" onClick={() => void save()}
          disabled={!ready || !shown || busy || (hard && !overrideReason.trim())}>{t('Save')}</Button>
      </DialogActions>
    </Dialog>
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
