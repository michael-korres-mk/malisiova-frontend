import { useEffect, useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import Alert from '@mui/material/Alert'
import Button from '@mui/material/Button'
import Dialog from '@mui/material/Dialog'
import DialogActions from '@mui/material/DialogActions'
import DialogContent from '@mui/material/DialogContent'
import DialogTitle from '@mui/material/DialogTitle'
import MenuItem from '@mui/material/MenuItem'
import TextField from '@mui/material/TextField'
import api, { apiErrorMessage } from '@/lib/api'
import { successToast } from '@/lib/toast'
import { useGroups } from '@/features/organization/queries'
import { groupOptions, lessonOptionsOf } from '@/features/organization/groupOptions'
import { usePeopleOptions } from '@/features/organization/forms'
import { checkSlot, PROGRAM_KEY, useHourSets, useRooms, type SlotRequest, type SlotView, type ViolationView } from './queries'
import HourTimes from './HourTimes'
import { choiceReady, hoursOf, onDay, initialChoice, timeFields, type TimeChoice } from './timeChoice'
import Violations from './Violations'
import { DAY_NAMES, DAYS } from './texts'

/** What the dialog opens with: an existing line, or the day and time of an empty cell. */
export type SlotTarget = { slotId: number } | { dayOfWeek: SlotRequest['dayOfWeek']; startTime: string; groupId?: number; teacherId?: number; roomId?: number }

interface Draft {
  groupId: string
  lessonId: string
  teacherId: string
  roomId: string
  dayOfWeek: SlotRequest['dayOfWeek']
  /** By numbered hours or at free times (SCH-TT-002); null on a new line until chosen by hand: it then follows the day and the group (one-to-one: free time). */
  time: TimeChoice | null
  /** The time clicked in the calendar, for the first choice. */
  clicked: string
  /** The line was by hours when opened: free times equal to its own leave it on them (the server reads an echo). */
  byHours?: boolean
  validFrom: string
  validTo: string
  version?: number
}

const text = (value: number | string | null | undefined) => (value == null ? '' : String(value))
const id = (value: string) => (value ? Number(value) : null)

const fromSlot = (slot: SlotView): Draft => ({
  groupId: text(slot.group.id), lessonId: text(slot.lesson.id), teacherId: text(slot.teacher?.id), roomId: text(slot.room?.id),
  dayOfWeek: slot.dayOfWeek, clicked: slot.startTime, byHours: slot.firstHour != null,
  time: slot.firstHour != null
    ? { byHours: true, hourSetId: slot.hourSetId, firstHour: String(slot.firstHour), lastHour: String(slot.lastHour ?? slot.firstHour), startTime: slot.startTime, endTime: slot.endTime ?? '' }
    : { byHours: false, firstHour: '', lastHour: '', startTime: slot.startTime, endTime: slot.endTime ?? '' },
  validFrom: slot.validFrom ?? '', validTo: slot.validTo ?? '', version: slot.version ?? undefined,
})

const toRequest = (draft: Draft, time: TimeChoice): SlotRequest => ({
  groupId: Number(draft.groupId), lessonId: Number(draft.lessonId), teacherId: id(draft.teacherId), roomId: id(draft.roomId),
  dayOfWeek: draft.dayOfWeek, ...timeFields(time), ...(time.byHours ? {} : { endTime: time.endTime || null }),
  validFrom: draft.validFrom || null, validTo: draft.validTo || null, version: draft.version ?? null,
})

const ready = (draft: Draft, time: TimeChoice) => !!(draft.groupId && draft.lessonId && draft.dayOfWeek && choiceReady(time))

const today = () => new Date().toISOString().slice(0, 10)

/**
 * A line of the draft timetable (SCH-TT-001): group, lesson, teacher, room, day and time. The checker runs as it is
 * filled in, so conflicts show before saving; in a draft they never block (SCH-CHK-001).
 */
export default function SlotDialog({ target, onClose }: { target: SlotTarget; onClose: () => void }) {
  const { t } = useTranslation()
  const queryClient = useQueryClient()
  const slotId = 'slotId' in target ? target.slotId : undefined
  const [draft, setDraft] = useState<Draft | null>('slotId' in target ? null : {
    groupId: text(target.groupId), lessonId: '', teacherId: text(target.teacherId), roomId: text(target.roomId),
    dayOfWeek: target.dayOfWeek, clicked: target.startTime, time: null, validFrom: '', validTo: '',
  })
  const [violations, setViolations] = useState<ViolationView[] | null>(null)
  /** Why the checker refused the line (e.g. a teacher not assigned to the lesson): saving would be refused too. */
  const [refused, setRefused] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [confirmDelete, setConfirmDelete] = useState(false)
  const groups = useGroups()
  const teachers = usePeopleOptions('v1/teachers')
  const rooms = useRooms(true)
  const hourSets = useHourSets()

  // The hours of the line's weekday as of its first day (SCH-TT-002); a new line starts on them unless one-to-one.
  const day = draft ? hoursOf(hourSets.data ?? [], draft.dayOfWeek, draft.validFrom || today(), draft.time?.byHours ? draft.time.hourSetId : null) : null
  const oneToOne = (groups.data ?? []).find(group => String(group.id) === draft?.groupId)?.kind === 'ONE_TO_ONE'
  const asked = draft?.time ?? (day ? initialChoice(day, oneToOne, draft?.clicked) : null)
  const time = asked && day ? onDay(asked, day) : asked
  const setTime = (next: TimeChoice) => setDraft(previous => (previous ? { ...previous, time: next } : previous))

  useEffect(() => {
    if (!slotId) return
    let current = true
    api.get<SlotView>(`v1/program/slots/${slotId}`)
      .then(response => { if (current) setDraft(fromSlot(response.data)) })
      .catch(failure => { if (current) setError(apiErrorMessage(failure) || t('Something went wrong, please try again')) })
    return () => { current = false }
  }, [slotId, t])

  // The checker, a moment after the last change.
  const checkKey = draft && time && hourSets.isFetched && ready(draft, time) ? JSON.stringify(toRequest(draft, time)) : ''
  useEffect(() => {
    if (!checkKey) return
    let current = true
    const timer = setTimeout(() => {
      checkSlot(JSON.parse(checkKey) as SlotRequest, slotId)
        .then(found => { if (current) { setViolations(found); setRefused('') } })
        .catch(failure => {
          if (!current) return
          setViolations(null)
          setRefused(apiErrorMessage(failure) || t('Something went wrong, please try again'))
        })
    }, 300)
    return () => { current = false; clearTimeout(timer) }
  }, [checkKey, slotId, t])

  const set = (field: Exclude<keyof Draft, 'time'>, value: string) => setDraft(previous => {
    if (!previous) return previous
    const next = { ...previous, [field]: value }
    if (field === 'groupId') next.lessonId = ''
    return next
  })

  const done = async (message: string) => {
    await queryClient.invalidateQueries({ queryKey: [PROGRAM_KEY] })
    successToast(message)
    onClose()
  }
  const run = async (action: () => Promise<unknown>, message: string) => {
    setBusy(true)
    setError('')
    try {
      await action()
      await done(message)
    } catch (failure) {
      setError(apiErrorMessage(failure) || t('Something went wrong, please try again'))
    } finally {
      setBusy(false)
    }
  }
  const save = () => draft && time && run(
    () => (slotId ? api.put(`v1/program/slots/${slotId}`, toRequest(draft, time)) : api.post('v1/program/slots', toRequest(draft, time))),
    t('Lesson saved'))
  const remove = () => slotId && run(() => api.delete(`v1/program/slots/${slotId}`), t('Lesson removed'))

  const lessons = lessonOptionsOf(groups.data ?? [], draft?.groupId)
  const select = (field: Exclude<keyof Draft, 'time'>, label: string, options: { id: unknown; title: string }[], extra: object = {}) => (
    <TextField select fullWidth label={label} value={draft?.[field] ?? ''} onChange={event => set(field, event.target.value)}
      slotProps={{ select: { displayEmpty: true }, inputLabel: { shrink: true } }} {...extra}>
      {options.map(option => <MenuItem key={String(option.id)} value={String(option.id)}>{option.title}</MenuItem>)}
    </TextField>
  )

  return (
    <Dialog open onClose={onClose} fullWidth maxWidth="sm" aria-labelledby="slot-dialog-title">
      <DialogTitle id="slot-dialog-title">{slotId ? t('Edit lesson') : t('New lesson')}</DialogTitle>
      <DialogContent>
        {!draft ? <p className="mv-body-s">{error || t('Loading…')}</p> : (
          <div className="mv-slot-form">
            {select('groupId', t('Class'), groupOptions(groups.data), { required: true })}
            {select('lessonId', t('Lesson'), lessons, { required: true, disabled: !draft.groupId })}
            {select('teacherId', t('Teacher'), [{ id: '', title: t("The group's teacher for the lesson") }, ...teachers])}
            {select('roomId', t('Room'), [{ id: '', title: t('No room') }, ...(rooms.data ?? []).filter(room => room.enabled)])}
            {select('dayOfWeek', t('Day'), DAYS.map(day => ({ id: day, title: t(DAY_NAMES[day]) })), { required: true })}
            {time && day && <HourTimes choice={time} day={day} onChange={setTime} endHelp={draft?.byHours && !time.byHours ? t('Other times than its hours make it a free-time line; the same times keep its hours') : t('Empty: the lesson length')} required />}
            <div className="mv-slot-form__pair">
              <TextField type="date" label={t('From')} value={draft.validFrom} slotProps={{ inputLabel: { shrink: true } }}
                helperText={t('Empty: the whole school year')} onChange={event => set('validFrom', event.target.value)} />
              <TextField type="date" label={t('Until')} value={draft.validTo} slotProps={{ inputLabel: { shrink: true } }}
                onChange={event => set('validTo', event.target.value)} />
            </div>
            {time && ready(draft, time) && (refused ? <Alert severity="warning">{refused}</Alert> : <Violations violations={violations} />)}
            {error && <Alert severity="error">{error}</Alert>}
          </div>
        )}
      </DialogContent>
      <DialogActions>
        {slotId && !confirmDelete && (
          <Button color="error" onClick={() => setConfirmDelete(true)} disabled={busy} sx={{ mr: 'auto' }}>{t('Delete')}</Button>
        )}
        {slotId && confirmDelete && (
          <Button color="error" variant="contained" onClick={() => void remove()} disabled={busy} sx={{ mr: 'auto' }}>
            {t('Delete this lesson every week')}
          </Button>
        )}
        <Button onClick={onClose}>{t('Cancel')}</Button>
        <Button variant="contained" onClick={() => void save()} disabled={busy || !draft || !time || !ready(draft, time)}>{t('Save')}</Button>
      </DialogActions>
    </Dialog>
  )
}
