import { useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import Alert from '@mui/material/Alert'
import Button from '@mui/material/Button'
import Checkbox from '@mui/material/Checkbox'
import Chip from '@mui/material/Chip'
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
import ToggleButton from '@mui/material/ToggleButton'
import ToggleButtonGroup from '@mui/material/ToggleButtonGroup'
import api, { apiErrorMessage } from '@/lib/api'
import { formatDate, formatDateTime, isoDate } from '@/lib/format'
import { useSession } from '@/lib/session'
import { successToast } from '@/lib/toast'
import type { components } from '@/api/v1'
import { ALL, usePeopleOptions } from '@/features/organization/forms'
import { PROGRAM_KEY, useHourSets } from './queries'
import { ordinal } from './hours'
import { dayOfWeek } from './layout'
import { hoursOf } from './timeChoice'
import { CONSTRAINT_KIND_NAMES, CONSTRAINT_SOURCE_NAMES, DAY_NAMES, DAYS } from './texts'

type ConstraintView = components['schemas']['ConstraintView']
type ConstraintKind = components['schemas']['ConstraintKind']
type RoundView = components['schemas']['RoundView']
type RoundAnswerView = components['schemas']['RoundAnswerView']
type RoundAnswerState = components['schemas']['RoundAnswerState']
type DayOfWeek = (typeof DAYS)[number]
type Option = { id: number; title: string }

const CONSTRAINTS = 'v1/availability/constraints'
const ROUNDS = 'v1/availability/rounds'
const KEY = [PROGRAM_KEY, 'availability']
const ANSWER_NAMES: Record<RoundAnswerState, string> = { WAITING: 'Waiting', ANSWERED: 'Answered', NOTHING_TO_ADD: 'Nothing to add' }

function useAnswers(roundId: number | undefined) {
  return useQuery({
    queryKey: [...KEY, 'answers', roundId],
    queryFn: async () => (await api.get<RoundAnswerView[]>(`${ROUNDS}/${roundId}/answers`)).data,
    enabled: roundId != null,
  })
}

/** Runs a request, refreshes the constraints, the rounds and the calendar (it shows them) and tells how it went. */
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
  return { busy, error, run }
}

/** When a constraint applies: "every Monday 16:00–18:00" or "12/03/2027, 17:00–19:00" or "12/03/2027 – 14/03/2027, all day". */
function useWhen() {
  const { t } = useTranslation()
  return (constraint: ConstraintView) => {
    const hours = constraint.startTime && constraint.endTime ? `${constraint.startTime}–${constraint.endTime}` : t('all day')
    if (constraint.dayOfWeek) return t('every {day} {hours}', { day: t(DAY_NAMES[constraint.dayOfWeek]), hours })
    const days = constraint.fromDate === constraint.toDate
      ? formatDate(constraint.fromDate) : `${formatDate(constraint.fromDate)} – ${formatDate(constraint.toDate)}`
    return `${days}, ${hours}`
  }
}

/**
 * When people cannot have lessons (SCH-AVL-001): a teacher's own, a guardian's for their child, and for the secretariat
 * every one at the center, which it may also enter for a teacher or student. The secretariat asks for them in rounds
 * with a deadline; until the round ends the program is not published.
 */
export default function Availability({ area = 'admin' }: { area?: 'admin' | 'guardian' }) {
  const { t } = useTranslation()
  const { hasAuthority, student } = useSession()
  const center = area === 'admin' && hasAuthority('availability_center_view')
  const canEditCenter = center && hasAuthority('availability_center_edit')
  const self = !center && hasAuthority('availability_self_edit')
  const childId = area === 'guardian' ? student?.id ?? null : null
  const rounds = useQuery({
    queryKey: [...KEY, 'rounds'],
    queryFn: async () => (await api.get<RoundView[]>(ROUNDS)).data,
    enabled: center || self,
  })
  const open = rounds.data?.find(round => round.open)
  return (
    <section className="mv-page mv-changes mv-setup">
      <header className="mv-page__header">
        <div>
          <h1 className="mv-heading-l">{t('Availability')}</h1>
          <p className="mv-body-s">{center ? t('Availability help center') : area === 'guardian' ? t('Availability help guardian') : t('Availability help teacher')}</p>
        </div>
      </header>
      {!center && open && (area !== 'guardian' || childId) && <MyAnswer round={open} childId={childId} />}
      {center && <Rounds rounds={rounds.data ?? []} loading={rounds.isLoading} canEdit={canEditCenter} />}
      {(center || self) && (area !== 'guardian' || childId) && (
        <Constraints center={center} canEditCenter={canEditCenter} childId={childId}
          title={center ? t('Constraints at the center') : area === 'guardian' ? t('Constraints of {name}', { name: student?.title ?? `${student?.lastName} ${student?.firstName}` }) : t('My constraints')} />
      )}
    </section>
  )
}

// ---- Rounds ----

function Rounds({ rounds, loading, canEdit }: { rounds: RoundView[]; loading: boolean; canEdit: boolean }) {
  const { t } = useTranslation()
  const save = useSave()
  const [asking, setAsking] = useState(false)
  const open = rounds.find(round => round.open)
  const [picked, setPicked] = useState<number | null>(null)
  const shown = rounds.find(round => round.id === picked) ?? open
  return (
    <section aria-label={t('Collection rounds')}>
      <div className="mv-setup__head">
        <h2 className="mv-heading-s">{t('Collection rounds')}</h2>
        {canEdit && !open && <Button onClick={() => setAsking(true)}>{t('Ask for constraints')}</Button>}
      </div>
      <p className="mv-body-s">{t('Rounds help')}</p>
      {open && (
        <Alert severity="info" action={canEdit ? (
          <Button color="inherit" disabled={save.busy} sx={{ whiteSpace: 'nowrap' }}
            onClick={() => void save.run(() => api.post(`${ROUNDS}/${open.id}/close`), t('The round was closed'))}>{t('Close round')}</Button>
        ) : undefined}>
          {t('Open until {date}: teachers and guardians are entering their constraints; the program is published after it ends.', { date: formatDate(open.deadline) })}
        </Alert>
      )}
      {save.error && <Alert severity="error">{save.error}</Alert>}
      {shown && <RoundAnswers round={shown} />}
      {loading ? <p className="mv-body-s">{t('Loading…')}</p> : !rounds.length ? <p className="mv-body-s">{t('No rounds yet')}</p> : (
        <Table size="small" className="mv-table">
          <TableHead><TableRow><TableCell>{t('School year')}</TableCell><TableCell>{t('Opened')}</TableCell><TableCell>{t('Deadline')}</TableCell><TableCell>{t('Message')}</TableCell><TableCell>{t('State')}</TableCell><TableCell /></TableRow></TableHead>
          <TableBody>
            {rounds.map(round => (
              <TableRow key={round.id}>
                <TableCell>{round.schoolYear.title}</TableCell>
                <TableCell>{formatDateTime(round.openedAt)}{round.openedBy && `, ${round.openedBy.title}`}</TableCell>
                <TableCell>{formatDate(round.deadline)}</TableCell>
                <TableCell>{round.message ?? '—'}</TableCell>
                <TableCell>{round.open ? t('In progress') : round.closedAt ? t('Closed on {date}', { date: formatDate(round.closedAt) }) : t('Ended')}</TableCell>
                <TableCell align="right">
                  {round.id !== shown?.id && <Button size="small" onClick={() => setPicked(round.id)}>{t('Who answered')}</Button>}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      )}
      {asking && <RoundDialog onClose={() => setAsking(false)} />}
    </section>
  )
}

/** Who was asked in a round and how they answered (item 148), waiting first. */
function RoundAnswers({ round }: { round: RoundView }) {
  const { t } = useTranslation()
  const answers = useAnswers(round.id)
  const [waitingOnly, setWaitingOnly] = useState(false)
  const lines = answers.data ?? []
  const count = (state: RoundAnswerState) => lines.filter(line => line.state === state).length
  const order: RoundAnswerState[] = ['WAITING', 'NOTHING_TO_ADD', 'ANSWERED']
  const shown = lines.filter(line => !waitingOnly || line.state === 'WAITING')
    .sort((a, b) => order.indexOf(a.state) - order.indexOf(b.state))
  return (
    <section aria-label={t('Answers to the round of {date}', { date: formatDate(round.openedAt) })} className="mv-setup__answers">
      <div className="mv-setup__head">
        <h3 className="mv-heading-s">{t('Answers to the round of {date}', { date: formatDate(round.openedAt) })}</h3>
        <FormControlLabel control={<Checkbox checked={waitingOnly} onChange={event => setWaitingOnly(event.target.checked)} />} label={t('Only those waiting')} />
      </div>
      {answers.isLoading ? <p className="mv-body-s">{t('Loading…')}</p> : (
        <>
          <p className="mv-body-s">
            {t('{answered} answered, {nothing} have nothing to add, {waiting} waiting', { answered: count('ANSWERED'), nothing: count('NOTHING_TO_ADD'), waiting: count('WAITING') })}
            {round.open && ' ' + t('Those waiting are reminded two days before the deadline.')}
          </p>
          <Table size="small" className="mv-table">
            <TableHead><TableRow><TableCell>{t('Person')}</TableCell><TableCell>{t('Answer')}</TableCell><TableCell>{t('When')}</TableCell></TableRow></TableHead>
            <TableBody>
              {shown.map(line => (
                <TableRow key={line.teacher ? `t${line.teacher.id}` : `s${line.student?.id}`}>
                  <TableCell>{line.teacher ? t('{name} (teacher)', { name: line.teacher.title }) : t('{name} (student)', { name: line.student?.title })}</TableCell>
                  <TableCell><Chip size="small" label={t(ANSWER_NAMES[line.state])} color={line.state === 'WAITING' ? 'warning' : line.state === 'ANSWERED' ? 'success' : 'default'} variant="outlined" /></TableCell>
                  <TableCell>{line.at ? formatDateTime(line.at) : '—'}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </>
      )}
    </section>
  )
}

/** The open round for a teacher or a guardian: the deadline and message, and their answer or "Nothing to add". */
function MyAnswer({ round, childId }: { round: RoundView; childId: number | null }) {
  const { t } = useTranslation()
  const save = useSave()
  const answers = useAnswers(round.id)
  const mine = answers.data?.find(line => (childId ? line.student?.id === childId : line.teacher != null))
  const nothing = () => save.run(() => api.post(`${ROUNDS}/${round.id}/nothing-to-add`, { studentId: childId }), t('Your answer was sent'))
  return (
    <Alert severity={mine && mine.state !== 'WAITING' ? 'success' : 'info'} action={mine?.state === 'WAITING' ? (
      <Button color="inherit" disabled={save.busy} onClick={() => void nothing()} sx={{ whiteSpace: 'nowrap' }}>{t('Nothing to add')}</Button>
    ) : undefined}>
      {t('The center asks for your constraints until {date}.', { date: formatDate(round.deadline) })}
      {mine?.state === 'ANSWERED' && mine.at && <> {t('Your constraints reached the center on {date}.', { date: formatDate(mine.at) })}</>}
      {mine?.state === 'NOTHING_TO_ADD' && mine.at && <> {t('You said on {date} that you have nothing to add.', { date: formatDate(mine.at) })}</>}
      {mine?.state === 'WAITING' && <> {t('Enter your constraints below, or say you have nothing to add.')}</>}
      {round.message && <span className="mv-setup__period">{round.message}</span>}
      {save.error && <span className="mv-setup__period">{save.error}</span>}
    </Alert>
  )
}

function RoundDialog({ onClose }: { onClose: () => void }) {
  const { t } = useTranslation()
  const save = useSave()
  const [deadline, setDeadline] = useState('')
  const [message, setMessage] = useState('')
  const submit = async () => {
    if (await save.run(() => api.post(ROUNDS, { deadline, message: message.trim() || null }), t('Teachers and guardians were asked'))) onClose()
  }
  return (
    <Dialog open onClose={onClose} fullWidth maxWidth="sm" aria-labelledby="round-dialog-title">
      <DialogTitle id="round-dialog-title">{t('Ask for constraints')}</DialogTitle>
      <DialogContent>
        <div className="mv-slot-form">
          <p className="mv-body-m">{t('Round dialog help')}</p>
          <TextField type="date" label={t('Deadline')} value={deadline} onChange={event => setDeadline(event.target.value)} required
            slotProps={{ inputLabel: { shrink: true }, htmlInput: { min: isoDate() } }} />
          <TextField label={t('Message')} value={message} onChange={event => setMessage(event.target.value)} multiline minRows={2}
            helperText={t('Sent with the request')} slotProps={{ htmlInput: { maxLength: 1000 } }} />
          {save.error && <Alert severity="error">{save.error}</Alert>}
        </div>
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose}>{t('Close')}</Button>
        <Button variant="contained" onClick={() => void submit()} disabled={!deadline || save.busy}>{t('Ask')}</Button>
      </DialogActions>
    </Dialog>
  )
}

// ---- Constraints ----

function Constraints({ center, canEditCenter, childId, title }: { center: boolean; canEditCenter: boolean; childId: number | null; title: string }) {
  const { t } = useTranslation()
  const when = useWhen()
  const [editing, setEditing] = useState<ConstraintView | 'new' | null>(null)
  const constraints = useQuery({
    queryKey: [...KEY, 'constraints', childId],
    queryFn: async () => (await api.get<ConstraintView[]>(CONSTRAINTS, childId ? { params: { student: childId } } : undefined)).data,
  })
  const person = (constraint: ConstraintView) => constraint.teacher?.title ?? constraint.student?.title ?? ''
  const list = [...(constraints.data ?? [])].sort((a, b) =>
    person(a).localeCompare(person(b)) || (a.dayOfWeek ? DAYS.indexOf(a.dayOfWeek as DayOfWeek) : 7) - (b.dayOfWeek ? DAYS.indexOf(b.dayOfWeek as DayOfWeek) : 7)
    || a.fromDate.localeCompare(b.fromDate) || (a.startTime ?? '').localeCompare(b.startTime ?? ''))
  const canAdd = center ? canEditCenter : true
  return (
    <section aria-label={title}>
      <div className="mv-setup__head">
        <h2 className="mv-heading-s">{title}</h2>
        {canAdd && <Button onClick={() => setEditing('new')}>{t('New constraint')}</Button>}
      </div>
      {constraints.isLoading ? <p className="mv-body-s">{t('Loading…')}</p> : !list.length ? <p className="mv-body-s">{t('No constraints')}</p> : (
        <Table size="small" className="mv-table">
          <TableHead>
            <TableRow>
              {center && <TableCell>{t('Person')}</TableCell>}
              <TableCell>{t('Kind')}</TableCell><TableCell>{t('When')}</TableCell><TableCell>{t('Note')}</TableCell><TableCell>{t('Entered by')}</TableCell><TableCell />
            </TableRow>
          </TableHead>
          <TableBody>
            {list.map(constraint => (
              <TableRow key={constraint.id}>
                {center && <TableCell>{person(constraint)}{constraint.student ? ` (${t('student')})` : ''}</TableCell>}
                <TableCell>
                  <span className={`mv-status ${constraint.kind === 'UNAVAILABLE' ? 'mv-status--danger' : 'mv-status--info'}`}>{t(CONSTRAINT_KIND_NAMES[constraint.kind])}</span>
                </TableCell>
                <TableCell>
                  {when(constraint)}
                  {constraint.dayOfWeek && <span className="mv-body-s mv-setup__period"> {formatDate(constraint.fromDate)} – {formatDate(constraint.toDate)}</span>}
                </TableCell>
                <TableCell>{constraint.note ?? (center && !constraint.noteShared && constraint.source !== 'CENTER' ? t('not shared') : '—')}</TableCell>
                <TableCell>
                  {t(CONSTRAINT_SOURCE_NAMES[constraint.source])}, {formatDate(constraint.modifiedAt)}
                  {center && constraint.changedAfterRound && <> <span className="mv-status mv-status--warning">{t('Changed after the round')}</span></>}
                </TableCell>
                <TableCell align="right">
                  {constraint.editable && (
                    <Button size="small" onClick={() => setEditing(constraint)} aria-label={t('Edit {name}', { name: when(constraint) })}>{t('Edit')}</Button>
                  )}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      )}
      {editing && (
        <ConstraintDialog constraint={editing === 'new' ? null : editing} center={center} childId={childId} onClose={() => setEditing(null)} />
      )}
    </section>
  )
}

function ConstraintDialog({ constraint, center, childId, onClose }: {
  constraint: ConstraintView | null; center: boolean; childId: number | null; onClose: () => void
}) {
  const { t } = useTranslation()
  const { hasAuthority } = useSession()
  const save = useSave()
  const [whose, setWhose] = useState<'teacher' | 'student'>(constraint?.student ? 'student' : 'teacher')
  const [personId, setPersonId] = useState(String(constraint?.teacher?.id ?? constraint?.student?.id ?? ''))
  const [kind, setKind] = useState<ConstraintKind>(constraint?.kind ?? 'UNAVAILABLE')
  const [weekly, setWeekly] = useState(constraint ? !!constraint.dayOfWeek : true)
  const [day, setDay] = useState<DayOfWeek>((constraint?.dayOfWeek as DayOfWeek | undefined) ?? 'MONDAY')
  const [allDay, setAllDay] = useState(constraint ? !constraint.startTime : false)
  const [startTime, setStartTime] = useState(constraint?.startTime ?? '')
  const [endTime, setEndTime] = useState(constraint?.endTime ?? '')
  const [fromDate, setFromDate] = useState(constraint?.fromDate ?? '')
  const [toDate, setToDate] = useState(constraint?.toDate ?? '')
  const [note, setNote] = useState(constraint?.note ?? '')
  const [noteShared, setNoteShared] = useState(constraint?.noteShared ?? true)
  const [confirm, setConfirm] = useState(false)
  // A shortcut to the times of the center's numbered hours on that weekday (SCH-TT-002, slice H5); times stay the rule.
  const hourSets = useHourSets()
  const asOf = fromDate || new Date().toLocaleDateString('sv-SE')
  const dayHours = hoursOf(Array.isArray(hourSets.data) ? hourSets.data : [], weekly ? day : dayOfWeek(asOf), asOf).hours
  // The secretariat enters one for a teacher or a student of the center.
  const teachers = usePeopleOptions('v1/teachers', center && !constraint && hasAuthority('structure_edit'))
  const students = useQuery({
    queryKey: ['lookup', 'v1/students', { enabled: true }],
    queryFn: async () => (await api.get<{ content: { id: number; firstName: string; lastName: string }[] }>('v1/students', { params: { enabled: true, size: ALL } })).data.content,
    enabled: center && !constraint && hasAuthority('students_view'),
    staleTime: 10 * 60_000,
  })
  const people: Option[] = whose === 'teacher' ? teachers as Option[]
    : (students.data ?? []).map(found => ({ id: found.id, title: `${found.lastName} ${found.firstName}` })).sort((a, b) => a.title.localeCompare(b.title))

  const timed = weekly || !allDay
  const body = {
    teacherId: center ? (constraint ? constraint.teacher?.id ?? null : whose === 'teacher' && personId ? Number(personId) : null) : null,
    studentId: center ? (constraint ? constraint.student?.id ?? null : whose === 'student' && personId ? Number(personId) : null) : childId,
    kind,
    dayOfWeek: weekly ? day : null,
    startTime: timed ? startTime || null : null,
    endTime: timed ? endTime || null : null,
    fromDate: fromDate || null,
    toDate: toDate || null,
    note: note.trim() || null,
    noteShared: center ? true : noteShared,
    version: constraint?.version ?? null,
  }
  const ready = (!center || !!constraint || !!personId) && (!timed || (!!startTime && !!endTime && endTime > startTime))
    && (weekly || !!fromDate) && (!fromDate || !toDate || toDate >= fromDate)
  const submit = async () => {
    if (await save.run(() => (constraint ? api.put(`${CONSTRAINTS}/${constraint.id}`, body) : api.post(CONSTRAINTS, body)),
      t('The constraint was saved'))) onClose()
  }
  const remove = async () => {
    if (constraint && await save.run(() => api.delete(`${CONSTRAINTS}/${constraint.id}`), t('The constraint was deleted'))) onClose()
  }
  const name = constraint?.teacher?.title ?? constraint?.student?.title
  return (
    <Dialog open onClose={onClose} fullWidth maxWidth="sm" aria-labelledby="constraint-dialog-title">
      <DialogTitle id="constraint-dialog-title">{constraint ? t('Constraint') + (center && name ? `: ${name}` : '') : t('New constraint')}</DialogTitle>
      <DialogContent>
        <div className="mv-slot-form">
          {center && !constraint && (
            <>
              <ToggleButtonGroup exclusive size="small" value={whose} onChange={(_, value) => { if (value) { setWhose(value); setPersonId('') } }} aria-label={t('For')}>
                <ToggleButton value="teacher">{t('A teacher')}</ToggleButton>
                <ToggleButton value="student">{t('A student')}</ToggleButton>
              </ToggleButtonGroup>
              <TextField select label={whose === 'teacher' ? t('Teacher') : t('Student')} value={personId} required
                onChange={event => setPersonId(event.target.value)}>
                {people.map(option => <MenuItem key={option.id} value={String(option.id)}>{option.title}</MenuItem>)}
              </TextField>
            </>
          )}
          <ToggleButtonGroup exclusive size="small" value={kind} onChange={(_, value) => value && setKind(value)} aria-label={t('Kind')}>
            <ToggleButton value="UNAVAILABLE">{t(CONSTRAINT_KIND_NAMES.UNAVAILABLE)}</ToggleButton>
            <ToggleButton value="PREFER_NOT">{t(CONSTRAINT_KIND_NAMES.PREFER_NOT)}</ToggleButton>
          </ToggleButtonGroup>
          <p className="mv-body-s">{kind === 'UNAVAILABLE' ? t('Unavailable help') : t('Prefer not help')}</p>
          <ToggleButtonGroup exclusive size="small" value={weekly ? 'weekly' : 'once'} onChange={(_, value) => value && setWeekly(value === 'weekly')} aria-label={t('How often')}>
            <ToggleButton value="weekly">{t('Every week')}</ToggleButton>
            <ToggleButton value="once">{t('On certain days')}</ToggleButton>
          </ToggleButtonGroup>
          {weekly && (
            <TextField select label={t('Day')} value={day} onChange={event => setDay(event.target.value as DayOfWeek)}>
              {DAYS.map(name => <MenuItem key={name} value={name}>{t(DAY_NAMES[name])}</MenuItem>)}
            </TextField>
          )}
          {!weekly && (
            <FormControlLabel control={<Checkbox checked={allDay} onChange={event => setAllDay(event.target.checked)} />} label={t('All day')} />
          )}
          {timed && (
            <div className="mv-slot-form__pair">
              <TextField type="time" label={t('From time')} value={startTime} onChange={event => setStartTime(event.target.value)} required slotProps={{ inputLabel: { shrink: true } }} />
              <TextField type="time" label={t('Until time')} value={endTime} onChange={event => setEndTime(event.target.value)} required slotProps={{ inputLabel: { shrink: true } }} />
            </div>
          )}
          {timed && dayHours.length > 0 && (
            <div className="mv-slot-form__pair">
              <TextField select label={t('From hour')} value={dayHours.find(hour => hour.startTime === startTime)?.number ?? ''}
                onChange={event => setStartTime(dayHours.find(hour => hour.number === Number(event.target.value))?.startTime ?? startTime)}
                helperText={t('Fills the times')}>
                {dayHours.map(hour => <MenuItem key={hour.number} value={hour.number}>{`${ordinal(hour.number)} (${hour.startTime})`}</MenuItem>)}
              </TextField>
              <TextField select label={t('Until hour')} value={dayHours.find(hour => hour.endTime === endTime)?.number ?? ''}
                onChange={event => setEndTime(dayHours.find(hour => hour.number === Number(event.target.value))?.endTime ?? endTime)}>
                {dayHours.map(hour => <MenuItem key={hour.number} value={hour.number}>{`${ordinal(hour.number)} (${hour.endTime})`}</MenuItem>)}
              </TextField>
            </div>
          )}
          <div className="mv-slot-form__pair">
            <TextField type="date" label={weekly ? t('Starting') : t('From')} value={fromDate} onChange={event => setFromDate(event.target.value)} required={!weekly}
              helperText={weekly ? t('Empty: the whole school year') : undefined} slotProps={{ inputLabel: { shrink: true } }} />
            <TextField type="date" label={weekly ? t('Until') : t('To')} value={toDate} onChange={event => setToDate(event.target.value)}
              helperText={weekly ? undefined : t('Empty: one day')} slotProps={{ inputLabel: { shrink: true }, htmlInput: { min: fromDate || undefined } }} />
          </div>
          <TextField label={t('Note')} value={note} onChange={event => setNote(event.target.value)} multiline minRows={2}
            helperText={t('For example the reason')} slotProps={{ htmlInput: { maxLength: 500 } }} />
          {!center && (
            <FormControlLabel control={<Checkbox checked={noteShared} onChange={event => setNoteShared(event.target.checked)} />} label={t('The center may read the note')} />
          )}
          {save.error && <Alert severity="error">{save.error}</Alert>}
        </div>
      </DialogContent>
      <DialogActions>
        {constraint && (confirm
          ? <Button color="error" onClick={() => void remove()} disabled={save.busy}>{t('Delete for good')}</Button>
          : <Button color="error" onClick={() => setConfirm(true)}>{t('Delete')}</Button>)}
        <span className="mv-grow" />
        <Button onClick={onClose}>{t('Close')}</Button>
        <Button variant="contained" onClick={() => void submit()} disabled={!ready || save.busy}>{t('Save')}</Button>
      </DialogActions>
    </Dialog>
  )
}
