import { useEffect, useMemo, useState } from 'react'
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
import IconButton from '@mui/material/IconButton'
import MenuItem from '@mui/material/MenuItem'
import TextField from '@mui/material/TextField'
import CloseIcon from '@mui/icons-material/Close'
import api, { apiErrorMessage } from '@/lib/api'
import { formatDate } from '@/lib/format'
import { successToast } from '@/lib/toast'
import type { components } from '@/api/v1'
import { ALL } from '@/features/organization/forms'
import { PROGRAM_KEY, type CalendarItem, type ViolationView } from './queries'
import { idempotencyKey, lessonOf, previewChange, violationsOf, type ChangeOperation, type ChangePreview } from './changes'
import type { SessionView } from './NewLessonDialog'
import Violations from './Violations'

type EnrollmentView = components['schemas']['EnrollmentView']
type Person = { id: number; title: string }

/**
 * Which students attend one lesson (SCH-CHG-001: CHANGE_PARTICIPANTS; owner decision 66: the group by default, room
 * left for exceptions): a student of the group stays away from this lesson only, or a student of another group of the
 * center joins it. The weekly program does not change. Previewed and applied like any change.
 */
export default function LessonStudentsDialog({ item, onClose }: { item: CalendarItem; onClose: () => void }) {
  const { t } = useTranslation()
  const queryClient = useQueryClient()
  const groupId = item.refs.groupId!
  const sessionId = item.refs.sessionId
  const members = useQuery({
    queryKey: [PROGRAM_KEY, 'group-students', groupId, item.date],
    queryFn: async () => (await api.get<EnrollmentView[]>(`v1/groups/${groupId}/students`, { params: { on: item.date } })).data,
  })
  /** The lesson's exceptions so far; a lesson beyond the stored weeks has none. */
  const stored = useQuery({
    queryKey: [PROGRAM_KEY, 'session', sessionId],
    queryFn: async () => (await api.get<SessionView[]>('v1/program/sessions', { params: { from: item.date, to: item.date, group: groupId } }))
      .data.find(session => session.id === sessionId) ?? null,
    enabled: !!sessionId,
  })
  const everyone = useQuery({
    queryKey: ['lookup', 'v1/students', { enabled: true }],
    queryFn: async () => (await api.get<{ content: { id: number; firstName: string; lastName: string }[] }>('v1/students', { params: { enabled: true, size: ALL } })).data.content,
    staleTime: 10 * 60_000,
  })
  const ready = members.isSuccess && (!sessionId || stored.isSuccess)
  const wasRemoved = useMemo(() => stored.data?.removedStudentIds ?? [], [stored.data])
  const wasAdded = useMemo(() => stored.data?.addedStudentIds ?? [], [stored.data])

  /** Edits over what is stored: members ticked off, and the guests. */
  const [away, setAway] = useState<number[] | null>(null)
  const [guests, setGuests] = useState<number[] | null>(null)
  const absent = away ?? wasRemoved
  const joined = guests ?? wasAdded
  const [pick, setPick] = useState('')
  const [note, setNote] = useState('')
  const [overrideReason, setOverrideReason] = useState('')
  const [notify, setNotify] = useState(true)
  const [preview, setPreview] = useState<ChangePreview | null>(null)
  const [refused, setRefused] = useState('')
  const [violations, setViolations] = useState<ViolationView[] | null>(null)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [key] = useState(idempotencyKey)

  const memberIds = (members.data ?? []).map(enrollment => enrollment.student.id)
  const names = new Map<number, string>((everyone.data ?? []).map(student => [student.id, `${student.lastName} ${student.firstName}`]))
  const others: Person[] = (everyone.data ?? []).filter(student => !memberIds.includes(student.id) && !joined.includes(student.id))
    .map(student => ({ id: student.id, title: `${student.lastName} ${student.firstName}` }))
    .sort((a, b) => a.title.localeCompare(b.title))

  const operations = useMemo<ChangeOperation[]>(() => {
    const add = [...wasRemoved.filter(id => !absent.includes(id)), ...joined.filter(id => !wasAdded.includes(id))]
    const remove = [...absent.filter(id => !wasRemoved.includes(id)), ...wasAdded.filter(id => !joined.includes(id))]
    return add.length || remove.length
      ? [{ type: 'CHANGE_PARTICIPANTS', ...lessonOf(item), addStudentIds: add.length ? add : undefined, removeStudentIds: remove.length ? remove : undefined }]
      : []
  }, [absent, joined, wasRemoved, wasAdded, item])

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
  const canApply = !!shown && !refused && (!needsReason || !!overrideReason.trim())

  const apply = async () => {
    setBusy(true)
    setError('')
    try {
      await api.post('v1/program/changes', { operations, note: note.trim() || null, overrideReason: overrideReason.trim() || null, notifyPeople: notify },
        { headers: { 'idempotency-key': key } })
      await queryClient.invalidateQueries({ queryKey: [PROGRAM_KEY] })
      successToast(t('The lesson\'s students were changed'))
      onClose()
    } catch (failure) {
      const found = violationsOf(failure)
      if (found?.length) setViolations(found)
      setError(apiErrorMessage(failure) || t('Something went wrong, please try again'))
    } finally {
      setBusy(false)
    }
  }

  const toggle = (id: number) => setAway(absent.includes(id) ? absent.filter(other => other !== id) : [...absent, id])

  return (
    <Dialog open onClose={onClose} fullWidth maxWidth="sm" aria-labelledby="lesson-students-title">
      <DialogTitle id="lesson-students-title">{t('Students of the lesson')}: {item.title}</DialogTitle>
      <DialogContent>
        <p className="mv-body-s">{formatDate(item.date)}, {item.startTime}–{item.endTime}. {t('Lesson students help')}</p>
        {!ready ? <p className="mv-body-s">{t('Loading…')}</p> : (
          <div className="mv-slot-form">
            <div className="mv-change__recipients" role="group" aria-label={t('Students of the class')}>
              {(members.data ?? []).map(enrollment => (
                <FormControlLabel key={enrollment.student.id} label={enrollment.student.title}
                  control={<Checkbox size="small" checked={!absent.includes(enrollment.student.id)} onChange={() => toggle(enrollment.student.id)} />} />
              ))}
            </div>
            {joined.length > 0 && (
              <ul className="mv-free-times__list" aria-label={t('From other classes')}>
                {joined.map(id => (
                  <li key={id}>
                    <span>{names.get(id) ?? `#${id}`} ({t('from another class')})</span>
                    <IconButton size="small" aria-label={t('Remove {name}', { name: names.get(id) ?? `#${id}` })} onClick={() => setGuests(joined.filter(other => other !== id))}>
                      <CloseIcon fontSize="small" />
                    </IconButton>
                  </li>
                ))}
              </ul>
            )}
            <TextField select label={t('Add a student from another class')} value={pick}
              onChange={event => { setGuests([...joined, Number(event.target.value)]); setPick('') }}>
              {others.map(student => <MenuItem key={student.id} value={String(student.id)}>{student.title}</MenuItem>)}
            </TextField>
            {!operations.length ? <p className="mv-body-s">{t('Nothing changed yet')}</p> : refused ? <Alert severity="warning">{refused}</Alert>
              : !shown ? <p className="mv-body-s">{t('Checking…')}</p> : (
                <>
                  <ul className="mv-change__steps" aria-label={t('What will change')}>
                    {shown.operations.map(step => <li key={step.position}><strong>{step.label}</strong>: {step.before} → {step.after}</li>)}
                  </ul>
                  <Violations violations={violations ?? shown.violations} />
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
        )}
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose}>{t('Close')}</Button>
        <Button variant="contained" onClick={() => void apply()} disabled={busy || !canApply}>{t('Apply change')}</Button>
      </DialogActions>
    </Dialog>
  )
}
