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
import api, { apiErrorMessage } from '@/lib/api'
import { formatDate } from '@/lib/format'
import { successToast } from '@/lib/toast'
import type { components } from '@/api/v1'
import { useGroups } from '@/features/organization/queries'
import { groupOptions, lessonOptionsOf } from '@/features/organization/groupOptions'
import { usePeopleOptions } from '@/features/organization/forms'
import { PROGRAM_KEY, useRooms, type ViolationView } from './queries'
import { idempotencyKey, previewChange, violationsOf, type ChangeOperation, type ChangePreview, clearingSteps, meetingsInWay, type MeetingInWay } from './changes'
import FreeTimes from './FreeTimes'
import Violations from './Violations'
import ClearMeetings from './ClearMeetings'

export type SessionView = components['schemas']['SessionView']

/** Where the dialog opens: an empty time of the calendar (with what the calendar shows), or a canceled lesson to make up. */
export interface NewLessonTarget {
  date?: string
  startTime?: string
  groupId?: number
  teacherId?: number
  roomId?: number
  makeupFor?: SessionView
}

const text = (value: number | null | undefined) => (value == null ? '' : String(value))
const id = (value: string) => (value ? Number(value) : undefined)

/**
 * One lesson outside the weekly program, on a day (SCH-CHG-001: ADD_SESSION), or the makeup for a canceled one
 * (SCH-MKP-001), which keeps its group and lesson. The preview checks it and lists who would be told before it is
 * applied; free times can be searched for it.
 */
export default function NewLessonDialog({ target, onClose }: { target: NewLessonTarget; onClose: () => void }) {
  const { t } = useTranslation()
  const queryClient = useQueryClient()
  const makeup = target.makeupFor
  const groups = useGroups()
  const teachers = usePeopleOptions('v1/teachers')
  const rooms = useRooms(true)
  const [groupId, setGroupId] = useState(text(makeup?.group.id ?? target.groupId))
  const [lessonId, setLessonId] = useState(text(makeup?.lesson.id))
  const [teacherId, setTeacherId] = useState(text(makeup?.teacher.id ?? target.teacherId))
  const [roomId, setRoomId] = useState(text(makeup?.room?.id ?? target.roomId))
  const [date, setDate] = useState(target.date ?? '')
  const [startTime, setStartTime] = useState(target.startTime ?? '')
  const [endTime, setEndTime] = useState('')
  const [note, setNote] = useState('')
  const [overrideReason, setOverrideReason] = useState('')
  const [notify, setNotify] = useState(true)
  const [preview, setPreview] = useState<ChangePreview | null>(null)
  const [refused, setRefused] = useState('')
  const [violations, setViolations] = useState<ViolationView[] | null>(null)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [key] = useState(idempotencyKey)
  const [cleared, setCleared] = useState<MeetingInWay[]>([])

  const operations = useMemo<ChangeOperation[]>(() => (groupId && lessonId && date && startTime ? [{
    type: 'ADD_SESSION', groupId: Number(groupId), lessonId: Number(lessonId), teacherId: id(teacherId), roomId: id(roomId),
    date, startTime, endTime: endTime || undefined, makeupForId: makeup?.id,
  }, ...clearingSteps(cleared, note)] : []), [groupId, lessonId, teacherId, roomId, date, startTime, endTime, makeup, cleared, note])

  // The preview, a moment after the last edit.
  const previewKey = operations.length ? JSON.stringify(operations) : ''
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
  const needsReason = !!shown?.overrideReasonRequired || !!violations?.some(violation => violation.severity === 'HARD')
  const recipients = shown?.recipients ?? []
  const ready = !!shown && !refused && (!needsReason || !!overrideReason.trim())

  const apply = async () => {
    setBusy(true)
    setError('')
    try {
      await api.post('v1/program/changes', {
        operations, note: note.trim() || null, overrideReason: overrideReason.trim() || null, notifyPeople: notify,
      }, { headers: { 'idempotency-key': key } })
      await queryClient.invalidateQueries({ queryKey: [PROGRAM_KEY] })
      successToast(makeup ? t('The makeup was scheduled') : t('The lesson was added'))
      onClose()
    } catch (failure) {
      const found = violationsOf(failure)
      if (found?.length) setViolations(found)
      setError(apiErrorMessage(failure) || t('Something went wrong, please try again'))
    } finally {
      setBusy(false)
    }
  }

  const select = (label: string, value: string, set: (value: string) => void, options: { id: unknown; title: string }[], extra: object = {}) => (
    <TextField select fullWidth label={label} value={value} onChange={event => set(event.target.value)}
      slotProps={{ select: { displayEmpty: true }, inputLabel: { shrink: true } }} {...extra}>
      {options.map(option => <MenuItem key={String(option.id)} value={String(option.id)}>{option.title}</MenuItem>)}
    </TextField>
  )

  return (
    <Dialog open onClose={onClose} fullWidth maxWidth="sm" aria-labelledby="new-lesson-title">
      <DialogTitle id="new-lesson-title">{makeup ? t('Makeup lesson') : t('Extra lesson')}</DialogTitle>
      <DialogContent>
        <div className="mv-slot-form">
          {makeup ? (
            <p className="mv-body-m">
              {t('Makes up for {lesson} of {group} on {date}, which was canceled.', { lesson: makeup.lesson.title, group: makeup.group.title, date: formatDate(makeup.date) })}
              {makeup.cancelReason && <> ({makeup.cancelReason})</>}
            </p>
          ) : <p className="mv-body-s">{t('Extra lesson help')}</p>}
          {!makeup && select(t('Class'), groupId, value => { setGroupId(value); setLessonId('') }, groupOptions(groups.data), { required: true })}
          {!makeup && select(t('Lesson'), lessonId, setLessonId, lessonOptionsOf(groups.data ?? [], groupId), { required: true, disabled: !groupId })}
          {select(t('Teacher'), teacherId, setTeacherId, [{ id: '', title: t("The group's teacher for the lesson") }, ...teachers])}
          {select(t('Room'), roomId, setRoomId, [{ id: '', title: t('No room') }, ...(rooms.data ?? []).filter(room => room.enabled)])}
          <TextField type="date" label={t('Date')} required value={date} slotProps={{ inputLabel: { shrink: true } }} onChange={event => setDate(event.target.value)} />
          <div className="mv-slot-form__pair">
            <TextField type="time" label={t('Start')} required value={startTime} slotProps={{ inputLabel: { shrink: true } }} onChange={event => setStartTime(event.target.value)} />
            <TextField type="time" label={t('End')} value={endTime} slotProps={{ inputLabel: { shrink: true } }}
              helperText={t('Empty: the lesson length')} onChange={event => setEndTime(event.target.value)} />
          </div>
          {groupId && lessonId && (
            <FreeTimes lesson={{ groupId: Number(groupId), lessonId: Number(lessonId), teacherId: id(teacherId) }} near={date || makeup?.date || ''}
              onPick={time => { setDate(time.date); setStartTime(time.startTime); setEndTime(time.endTime); if (time.room) setRoomId(String(time.room.id)) }} />
          )}
          {!operations.length ? null : refused ? <Alert severity="warning">{refused}</Alert> : !shown ? <p className="mv-body-s">{t('Checking…')}</p> : (
            <>
              <ul className="mv-change__steps" aria-label={t('What will change')}>
                {shown.operations.map(step => <li key={step.position}><strong>{step.label}</strong>: {step.after}</li>)}
              </ul>
              <Violations violations={violations ?? shown.violations} />
              <ClearMeetings found={meetingsInWay(violations ?? shown.violations)} cleared={cleared} onChange={found => { setCleared(found); setViolations(null) }} />
              {needsReason && (
                <TextField required multiline minRows={2} label={t('Why apply it despite the conflicts')} value={overrideReason}
                  onChange={event => setOverrideReason(event.target.value)} slotProps={{ htmlInput: { maxLength: 1000 } }} />
              )}
              <TextField label={t('Note for those affected')} value={note} onChange={event => setNote(event.target.value)} slotProps={{ htmlInput: { maxLength: 1000 } }} />
              <FormControlLabel control={<Checkbox checked={notify} onChange={event => setNotify(event.target.checked)} />}
                label={recipients.length ? t('Tell those affected ({count})', { count: recipients.length }) : t('Tell those affected')} />
            </>
          )}
          {error && <Alert severity="error">{error}</Alert>}
        </div>
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose}>{t('Close')}</Button>
        <Button variant="contained" onClick={() => void apply()} disabled={busy || !ready}>{makeup ? t('Schedule makeup') : t('Add lesson')}</Button>
      </DialogActions>
    </Dialog>
  )
}
