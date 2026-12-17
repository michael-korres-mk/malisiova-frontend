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
import { checkSlot, PROGRAM_KEY, useRooms, type SlotRequest, type SlotView, type ViolationView } from './queries'
import Violations from './Violations'
import { DAY_NAMES } from './texts'

const DAYS: SlotRequest['dayOfWeek'][] = ['MONDAY', 'TUESDAY', 'WEDNESDAY', 'THURSDAY', 'FRIDAY', 'SATURDAY', 'SUNDAY']

/** What the dialog opens with: an existing line, or the day and time of an empty cell. */
export type SlotTarget = { slotId: number } | { dayOfWeek: SlotRequest['dayOfWeek']; startTime: string; groupId?: number; teacherId?: number; roomId?: number }

interface Draft {
  groupId: string
  lessonId: string
  teacherId: string
  roomId: string
  dayOfWeek: SlotRequest['dayOfWeek']
  startTime: string
  endTime: string
  validFrom: string
  validTo: string
  version?: number
}

const text = (value: number | string | null | undefined) => (value == null ? '' : String(value))
const id = (value: string) => (value ? Number(value) : null)

const fromSlot = (slot: SlotView): Draft => ({
  groupId: text(slot.group.id), lessonId: text(slot.lesson.id), teacherId: text(slot.teacher?.id), roomId: text(slot.room?.id),
  dayOfWeek: slot.dayOfWeek, startTime: slot.startTime, endTime: slot.endTime ?? '', validFrom: slot.validFrom ?? '',
  validTo: slot.validTo ?? '', version: slot.version ?? undefined,
})

const toRequest = (draft: Draft): SlotRequest => ({
  groupId: Number(draft.groupId), lessonId: Number(draft.lessonId), teacherId: id(draft.teacherId), roomId: id(draft.roomId),
  dayOfWeek: draft.dayOfWeek, startTime: draft.startTime, endTime: draft.endTime || null,
  validFrom: draft.validFrom || null, validTo: draft.validTo || null, version: draft.version ?? null,
})

const ready = (draft: Draft) => !!(draft.groupId && draft.lessonId && draft.dayOfWeek && draft.startTime)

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
    dayOfWeek: target.dayOfWeek, startTime: target.startTime, endTime: '', validFrom: '', validTo: '',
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

  useEffect(() => {
    if (!slotId) return
    let current = true
    api.get<SlotView>(`v1/program/slots/${slotId}`)
      .then(response => { if (current) setDraft(fromSlot(response.data)) })
      .catch(failure => { if (current) setError(apiErrorMessage(failure) || t('Something went wrong, please try again')) })
    return () => { current = false }
  }, [slotId, t])

  // The checker, a moment after the last change.
  const checkKey = draft && ready(draft) ? JSON.stringify(toRequest(draft)) : ''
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

  const set = (field: keyof Draft, value: string) => setDraft(previous => {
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
  const save = () => draft && run(
    () => (slotId ? api.put(`v1/program/slots/${slotId}`, toRequest(draft)) : api.post('v1/program/slots', toRequest(draft))),
    t('Lesson saved'))
  const remove = () => slotId && run(() => api.delete(`v1/program/slots/${slotId}`), t('Lesson removed'))

  const lessons = lessonOptionsOf(groups.data ?? [], draft?.groupId)
  const select = (field: keyof Draft, label: string, options: { id: unknown; title: string }[], extra: object = {}) => (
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
            <div className="mv-slot-form__pair">
              <TextField type="time" label={t('Start')} required value={draft.startTime} slotProps={{ inputLabel: { shrink: true } }}
                onChange={event => set('startTime', event.target.value)} />
              <TextField type="time" label={t('End')} value={draft.endTime} slotProps={{ inputLabel: { shrink: true } }}
                helperText={t('Empty: the lesson length')} onChange={event => set('endTime', event.target.value)} />
            </div>
            <div className="mv-slot-form__pair">
              <TextField type="date" label={t('From')} value={draft.validFrom} slotProps={{ inputLabel: { shrink: true } }}
                helperText={t('Empty: the whole school year')} onChange={event => set('validFrom', event.target.value)} />
              <TextField type="date" label={t('Until')} value={draft.validTo} slotProps={{ inputLabel: { shrink: true } }}
                onChange={event => set('validTo', event.target.value)} />
            </div>
            {ready(draft) && (refused ? <Alert severity="warning">{refused}</Alert> : <Violations violations={violations} />)}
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
        <Button variant="contained" onClick={() => void save()} disabled={busy || !draft || !ready(draft)}>{t('Save')}</Button>
      </DialogActions>
    </Dialog>
  )
}
