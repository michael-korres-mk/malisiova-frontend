import { useEffect, useMemo, useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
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
import TextField from '@mui/material/TextField'
import ToggleButton from '@mui/material/ToggleButton'
import ToggleButtonGroup from '@mui/material/ToggleButtonGroup'
import api, { apiErrorMessage } from '@/lib/api'
import { successToast } from '@/lib/toast'
import { formatDate, isoDate } from '@/lib/format'
import { useSession } from '@/lib/session'
import { usePeopleOptions } from '@/features/organization/forms'
import { PROGRAM_KEY, useHourSets, useRooms, type CalendarItem, type ViolationView } from './queries'
import HourTimes from './HourTimes'
import { choiceChanged, choiceOfTime, onDay, choiceReady, choiceTimes, hoursOf, initialChoice, timeFields, type TimeChoice } from './timeChoice'
import { hourTimes } from './hours'
import { idempotencyKey, lessonOf, previewChange, violationsOf, type ChangeOperation, type ChangePreview, type ChangeView, clearingSteps, meetingsInWay, type MeetingInWay } from './changes'
import { dayOfWeek, toMinutes, toTime } from './layout'
import Violations from './Violations'
import FreeTimes from './FreeTimes'
import ClearMeetings from './ClearMeetings'
import { DAY_NAMES, DAYS } from './texts'

/** Where a dragged lesson was dropped: its new day and start. */
export interface Drop { date: string; startTime: string }

type Action = 'change' | 'cancel'
type Scope = 'once' | 'onwards'
/** Apply at once (the secretariat), or ask those affected first (SCH-RES-001). */
type How = 'apply' | 'ask'

const text = (value: number | null | undefined) => (value == null ? '' : String(value))

/**
 * Changing one lesson of the published program (SCH-CHG-001): move it, change its length, teacher or room, for this
 * lesson only or for the weekly lesson from this week on; or cancel it (or stop the weekly lesson from this week).
 * The preview shows what would change, its conflicts and who would be told, before anything is applied. Instead of
 * applying it, the change can be proposed: those affected answer first and the secretariat finalizes it (SCH-RES-001).
 * A teacher without the secretariat's rights only proposes, for their own lessons, without the preview, teacher or room.
 */
export default function LessonChangeDialog({ item, drop, onClose }: { item: CalendarItem; drop?: Drop; onClose: () => void }) {
  const { t } = useTranslation()
  const queryClient = useQueryClient()
  const { hasAuthority } = useSession()
  const canApply = hasAuthority('program_changes_edit')
  const teachers = usePeopleOptions('v1/teachers', canApply)
  const rooms = useRooms(canApply)
  const length = toMinutes(item.endTime) - toMinutes(item.startTime)
  const weekly = !!item.refs.slotId

  const [how, setHow] = useState<How>(canApply ? 'apply' : 'ask')
  const [respondBy, setRespondBy] = useState('')
  const [action, setAction] = useState<Action>('change')
  const [date, setDate] = useState(drop?.date ?? item.date)
  const [day, setDay] = useState<string>(dayOfWeek(drop?.date ?? item.date))
  const [scope, setScope] = useState<Scope>('once')
  const onwards = scope === 'onwards' && weekly
  const hourSets = useHourSets()
  const sets = hourSets.data ?? []
  const itemHours = item.firstHour == null ? 0 : (item.lastHour ?? item.firstHour) - item.firstHour + 1
  /**
   * When it takes place (SCH-TT-002): its own hours or times; dropped elsewhere, a lesson by hours keeps its number of
   * hours from the hour the drop falls in (on a day with hours), else the drop's time and its own length.
   */
  const [chosen, setChosen] = useState<TimeChoice | null>(null)
  const initial = (): TimeChoice => {
    const own = choiceOfTime(item)
    if (!drop) return own
    const end = toTime(toMinutes(drop.startTime) + length)
    if (item.firstHour == null) return { ...own, startTime: drop.startTime, endTime: end }
    // On the day now asked (the date or weekday may change after the drop), in the lesson's own set, as the server reads it.
    const dropped = initialChoice(hoursOf(sets, onwards ? day : dayOfWeek(date), onwards ? item.date : date, item.hourSetId),
      false, drop.startTime, end, itemHours)
    return dropped.byHours ? { ...dropped, hourSetId: item.hourSetId } : { ...own, byHours: false, startTime: drop.startTime, endTime: end }
  }
  const asked = chosen ?? initial()
  const setTime = (next: TimeChoice) => setChosen(next)
  const [teacherId, setTeacherId] = useState(text(item.refs.teacherId))
  const [roomId, setRoomId] = useState(text(item.refs.roomId))
  const [reason, setReason] = useState('')
  const [note, setNote] = useState('')
  const [overrideReason, setOverrideReason] = useState('')
  const [notify, setNotify] = useState(true)
  const [excluded, setExcluded] = useState<number[]>([])
  const [sendNow, setSendNow] = useState(false)
  const [preview, setPreview] = useState<ChangePreview | null>(null)
  const [refused, setRefused] = useState('')
  const [violations, setViolations] = useState<ViolationView[] | null>(null)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [key] = useState(idempotencyKey)
  const [cleared, setCleared] = useState<MeetingInWay[]>([])

  const lesson = lessonOf(item)
  const dayHours = onwards
    ? hoursOf(sets, day, item.date, asked.byHours ? asked.hourSetId : null)
    : hoursOf(sets, dayOfWeek(date), date, asked.byHours ? asked.hourSetId : null)
  const time = onDay(asked, dayHours)
  const shownTimes = choiceTimes(time, dayHours)
  const minutes = shownTimes.startTime && shownTimes.endTime ? toMinutes(shownTimes.endTime) - toMinutes(shownTimes.startTime) : 0
  const lessonSteps = useMemo<ChangeOperation[]>(() => {
    if (action === 'cancel') {
      return scope === 'onwards' && weekly
        ? [{ type: 'END_SLOT_FROM', slotId: item.refs.slotId!, fromDate: item.date }]
        : [{ type: 'CANCEL_SESSION', ...lesson, reason: reason.trim() || undefined }]
    }
    if (scope === 'onwards' && weekly) {
      const step: ChangeOperation = { type: 'CHANGE_SLOT_FROM', slotId: item.refs.slotId!, fromDate: item.date }
      if (day !== dayOfWeek(item.date)) step.dayOfWeek = day as ChangeOperation['dayOfWeek']
      if (choiceChanged(time, item)) Object.assign(step, timeFields(time))
      if (teacherId !== text(item.refs.teacherId)) step.teacherId = Number(teacherId)
      if (roomId && roomId !== text(item.refs.roomId)) step.roomId = Number(roomId)
      return Object.keys(step).length > 3 ? [step] : []
    }
    const steps: ChangeOperation[] = []
    // A lesson by hours moved to another day with the same hours keeps them there (the server gives their times).
    if (date !== item.date || choiceChanged(time, item)) {
      steps.push({ type: 'MOVE_SESSION', ...lesson, date, ...(choiceChanged(time, item) || item.firstHour == null ? timeFields(time) : {}) })
    }
    if (teacherId !== text(item.refs.teacherId)) steps.push({ type: 'CHANGE_TEACHER', ...lesson, teacherId: Number(teacherId) })
    if (roomId !== text(item.refs.roomId)) steps.push({ type: 'CHANGE_ROOM', ...lesson, roomId: roomId ? Number(roomId) : undefined })
    return steps
    // `lesson` is derived from `item`.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [action, scope, weekly, item, reason, date, day, time, teacherId, roomId])
  /** Meetings cleared out of the way go with the lesson's own steps, and only while there are any. */
  const operations = useMemo<ChangeOperation[]>(() => (lessonSteps.length && action === 'change'
    ? [...lessonSteps, ...clearingSteps(cleared, note)] : lessonSteps), [lessonSteps, action, cleared, note])

  // The preview, a moment after the last edit.
  const previewKey = canApply && operations.length && choiceReady(time) && hourSets.isFetched ? JSON.stringify(operations) : ''
  useEffect(() => {
    if (!previewKey) return
    let current = true
    const timer = setTimeout(() => {
      previewChange({ operations: JSON.parse(previewKey) as ChangeOperation[] })
        .then(found => { if (current) { setPreview(found); setRefused('') } })
        .catch(failure => {
          if (!current) return
          setPreview(null)
          setRefused(apiErrorMessage(failure) || t('Something went wrong, please try again'))
        })
    }, 300)
    return () => { current = false; clearTimeout(timer) }
  }, [previewKey, t])

  const shown = previewKey ? preview : null
  const asking = how === 'ask'
  const needsReason = !asking && !!shown?.overrideReasonRequired || !!violations?.some(violation => violation.severity === 'HARD')
  const recipients = shown?.recipients ?? []

  const apply = async () => {
    setBusy(true)
    setError('')
    try {
      if (asking) {
        await api.post<ChangeView>('v1/program/changes/proposals', { operations, note: note.trim(), respondBy: respondBy || null })
      } else {
        await api.post<ChangeView>('v1/program/changes', {
          operations, note: note.trim() || null, overrideReason: overrideReason.trim() || null,
          notifyPeople: notify, excludedRecipientIds: notify ? excluded : [], sendNow: notify && sendNow,
        }, { headers: { 'idempotency-key': key } })
      }
      await queryClient.invalidateQueries({ queryKey: [PROGRAM_KEY] })
      successToast(asking ? t('The proposal was sent') : t('The change was applied'))
      onClose()
    } catch (failure) {
      const found = violationsOf(failure)
      if (found?.length) setViolations(found)
      setError(apiErrorMessage(failure) || t('Something went wrong, please try again'))
    } finally {
      setBusy(false)
    }
  }

  const toggle = (id: number) => setExcluded(previous => (previous.includes(id) ? previous.filter(other => other !== id) : [...previous, id]))
  const ready = operations.length > 0 && !refused && (action === 'change' || scope === 'onwards' || !!reason.trim())
    && (asking ? !!note.trim() && (!canApply || !!shown) : !!shown && (!needsReason || !!overrideReason.trim()))

  return (
    <Dialog open onClose={onClose} fullWidth maxWidth="sm" aria-labelledby="change-dialog-title">
      <DialogTitle id="change-dialog-title">{canApply ? t('Change lesson') : t('Propose a change')}: {item.title}</DialogTitle>
      <DialogContent>
        <p className="mv-body-s">{t(DAY_NAMES[dayOfWeek(item.date)])} {formatDate(item.date)}, {hourTimes(item)}</p>
        <div className="mv-slot-form">
          {canApply && (
            <ToggleButtonGroup exclusive size="small" value={how} onChange={(_, value: How | null) => value && setHow(value)} aria-label={t('How')}>
              <ToggleButton value="apply">{t('Apply now')}</ToggleButton>
              <ToggleButton value="ask">{t('Ask those affected first')}</ToggleButton>
            </ToggleButtonGroup>
          )}
          {asking && <p className="mv-body-s">{t('Proposal help')}</p>}
          <ToggleButtonGroup exclusive size="small" value={action} onChange={(_, value: Action | null) => value && setAction(value)} aria-label={t('What to do')}>
            <ToggleButton value="change">{t('Move or change')}</ToggleButton>
            <ToggleButton value="cancel">{t('Cancel lesson')}</ToggleButton>
          </ToggleButtonGroup>
          {weekly && (
            <ToggleButtonGroup exclusive size="small" value={scope} onChange={(_, value: Scope | null) => value && setScope(value)} aria-label={t('Which lessons')}>
              <ToggleButton value="once">{t('This lesson only')}</ToggleButton>
              <ToggleButton value="onwards">{action === 'cancel' ? t('Stop it from this week on') : t('Every week from this one')}</ToggleButton>
            </ToggleButtonGroup>
          )}

          {action === 'change' && (
            <>
              {scope === 'once' ? (
                <TextField type="date" label={t('Date')} value={date} slotProps={{ inputLabel: { shrink: true } }} onChange={event => setDate(event.target.value)} />
              ) : (
                <TextField select label={t('Day')} value={day} onChange={event => setDay(event.target.value)}>
                  {DAYS.map(name => <MenuItem key={name} value={name}>{t(DAY_NAMES[name])}</MenuItem>)}
                </TextField>
              )}
              <HourTimes choice={time} day={dayHours} onChange={setTime} keepLength={length} />
              {canApply && scope === 'once' && (
                <FreeTimes lesson={{ ...lesson, minutes: minutes || length }} near={item.date}
                  onPick={free => { setDate(free.date); setChosen(choiceOfTime(free)); setRoomId(free.room ? String(free.room.id) : '') }} />
              )}
              {canApply && (
                <TextField select label={t('Teacher')} value={teacherId} onChange={event => setTeacherId(event.target.value)}>
                  {teachers.map(option => <MenuItem key={String(option.id)} value={String(option.id)}>{option.title}</MenuItem>)}
                </TextField>
              )}
              {canApply && <TextField select label={t('Room')} value={roomId} onChange={event => setRoomId(event.target.value)}
                slotProps={{ select: { displayEmpty: true }, inputLabel: { shrink: true } }}>
                {scope === 'once' || !item.refs.roomId ? <MenuItem value="">{scope === 'once' ? t('No room') : t('As now')}</MenuItem> : null}
                {(rooms.data ?? []).filter(room => room.enabled).map(room => <MenuItem key={room.id} value={String(room.id)}>{room.title}</MenuItem>)}
              </TextField>}
            </>
          )}
          {action === 'cancel' && scope === 'once' && (
            <TextField required label={t('Why is it canceled')} value={reason} onChange={event => setReason(event.target.value)} inputProps={{ maxLength: 500 }} />
          )}

          {asking && (
            <>
              <TextField required multiline minRows={2} label={t('Why is it proposed')} value={note}
                onChange={event => setNote(event.target.value)} inputProps={{ maxLength: 1000 }} />
              <TextField type="date" label={t('Answer by')} value={respondBy} helperText={t('Empty: no deadline')}
                slotProps={{ inputLabel: { shrink: true }, htmlInput: { min: isoDate() } }} onChange={event => setRespondBy(event.target.value)} />
            </>
          )}
          {!operations.length ? (
            <p className="mv-body-s">{t('Nothing changed yet')}</p>
          ) : !canApply ? null : refused ? (
            <Alert severity="warning">{refused}</Alert>
          ) : !shown ? (
            <p className="mv-body-s">{t('Checking…')}</p>
          ) : (
            <>
              <ul className="mv-change__steps" aria-label={t('What will change')}>
                {shown.operations.map(step => (
                  <li key={step.position}><strong>{step.label}</strong>: {step.before} → {step.after}</li>
                ))}
              </ul>
              <Violations violations={violations ?? shown.violations} />
              {action === 'change' && (
                <ClearMeetings found={meetingsInWay(violations ?? shown.violations)} cleared={cleared} onChange={found => { setCleared(found); setViolations(null) }} />
              )}
              {asking && <p className="mv-body-s">{t('Those asked')}: {recipients.map(recipient => recipient.person.title).join(', ')}</p>}
              {!asking && needsReason && (
                <TextField required multiline minRows={2} label={t('Why apply it despite the conflicts')} value={overrideReason}
                  onChange={event => setOverrideReason(event.target.value)} inputProps={{ maxLength: 1000 }} />
              )}
              {!asking && <TextField label={t('Note for those affected')} value={note} onChange={event => setNote(event.target.value)} inputProps={{ maxLength: 1000 }} />}
              {!asking && <FormControlLabel control={<Checkbox checked={notify} onChange={event => setNotify(event.target.checked)} />}
                label={recipients.length ? t('Tell those affected ({count})', { count: recipients.length - excluded.length }) : t('Tell those affected')} />}
              {!asking && notify && recipients.length > 0 && (
                <div className="mv-change__recipients" aria-label={t('Who will be told')}>
                  {recipients.map(recipient => (
                    <FormControlLabel key={`${recipient.role}-${recipient.person.id}`}
                      control={<Checkbox size="small" checked={!excluded.includes(recipient.person.id)} onChange={() => toggle(recipient.person.id)} />}
                      label={`${recipient.person.title} (${recipient.role === 'TEACHER' ? t('teacher') : t('guardian')})`} />
                  ))}
                </div>
              )}
              {!asking && notify && (
                <FormControlLabel control={<Checkbox checked={sendNow} onChange={event => setSendNow(event.target.checked)} />}
                  label={t('Send now instead of after the short wait')} />
              )}
            </>
          )}
          {error && <Alert severity="error">{error}</Alert>}
        </div>
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose}>{t('Close')}</Button>
        <Button variant="contained" onClick={() => void apply()} disabled={busy || !ready}>{asking ? t('Send proposal') : t('Apply change')}</Button>
      </DialogActions>
    </Dialog>
  )
}
