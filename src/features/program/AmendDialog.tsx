import { useState } from 'react'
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
import { isoDate } from '@/lib/format'
import { successToast } from '@/lib/toast'
import { PROGRAM_KEY } from './queries'
import type { ChangeOperation, ChangeView } from './changes'
import { toMinutes, toTime } from './layout'
import { DAY_NAMES, DAYS, OPERATION_NAMES } from './texts'

/**
 * Amending an open proposal (SCH-RES-001): its reason, answer-by date and the steps' days, times and cancel reasons;
 * other parts of a step stay as proposed. Every answer is asked again (the next revision).
 */
export default function AmendDialog({ change, onClose }: { change: ChangeView; onClose: () => void }) {
  const { t } = useTranslation()
  const queryClient = useQueryClient()
  const [steps, setSteps] = useState<ChangeOperation[]>(change.proposedSteps ?? [])
  const [note, setNote] = useState(change.note ?? '')
  const [respondBy, setRespondBy] = useState(change.respondBy ?? '')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const sameLength = change.operations.length === steps.length

  const set = (index: number, changes: Partial<ChangeOperation>) =>
    setSteps(previous => previous.map((step, at) => (at === index ? { ...step, ...changes } : step)))
  /** A new start keeps the step's length as proposed. */
  const start = (index: number, value: string) => {
    const asked = change.proposedSteps?.[index]
    const span = asked?.startTime && asked.endTime ? toMinutes(asked.endTime) - toMinutes(asked.startTime) : 0
    set(index, value && span > 0 ? { startTime: value, endTime: toTime(toMinutes(value) + span) } : { startTime: value })
  }

  const save = async () => {
    setBusy(true)
    setError('')
    try {
      await api.put(`v1/program/changes/${change.id}/proposal`, { operations: steps, note: note.trim(), respondBy: respondBy || null })
      await queryClient.invalidateQueries({ queryKey: [PROGRAM_KEY] })
      successToast(t('The proposal was amended; everyone is asked again'))
      onClose()
    } catch (failure) {
      setError(apiErrorMessage(failure) || t('Something went wrong, please try again'))
    } finally {
      setBusy(false)
    }
  }

  const times = (index: number, step: ChangeOperation) => (
    <div className="mv-slot-form__pair">
      <TextField type="time" label={t('Start')} value={step.startTime ?? ''} slotProps={{ inputLabel: { shrink: true } }} onChange={event => start(index, event.target.value)} />
      <TextField type="time" label={t('End')} value={step.endTime ?? ''} slotProps={{ inputLabel: { shrink: true } }} onChange={event => set(index, { endTime: event.target.value })} />
    </div>
  )

  return (
    <Dialog open onClose={onClose} fullWidth maxWidth="sm" aria-labelledby="amend-dialog-title">
      <DialogTitle id="amend-dialog-title">{t('Amend proposal')} #{change.id}</DialogTitle>
      <DialogContent>
        <div className="mv-slot-form">
          <Alert severity="info">{t('Amending asks everyone again; their answers so far are cleared.')}</Alert>
          {steps.map((step, index) => (
            <fieldset key={index} className="mv-amend__step">
              <legend className="mv-body-s">
                <strong>{t(OPERATION_NAMES[step.type] ?? step.type)}</strong>{sameLength && `: ${change.operations[index].label}`}
              </legend>
              {sameLength && <p className="mv-body-s">{t('Now proposed')}: {change.operations[index].after}</p>}
              {step.type === 'MOVE_SESSION' && (
                <>
                  <TextField type="date" label={t('Date')} value={step.date ?? ''} slotProps={{ inputLabel: { shrink: true } }} onChange={event => set(index, { date: event.target.value })} />
                  {times(index, step)}
                </>
              )}
              {step.type === 'CHANGE_SLOT_FROM' && (
                <>
                  <TextField select label={t('Day')} value={step.dayOfWeek ?? ''} slotProps={{ select: { displayEmpty: true }, inputLabel: { shrink: true } }}
                    onChange={event => set(index, { dayOfWeek: (event.target.value || undefined) as ChangeOperation['dayOfWeek'] })}>
                    <MenuItem value="">{t('As now')}</MenuItem>
                    {DAYS.map(name => <MenuItem key={name} value={name}>{t(DAY_NAMES[name])}</MenuItem>)}
                  </TextField>
                  {times(index, step)}
                </>
              )}
              {step.type === 'CANCEL_SESSION' && (
                <TextField label={t('Why is it canceled')} value={step.reason ?? ''} onChange={event => set(index, { reason: event.target.value })}
                  slotProps={{ htmlInput: { maxLength: 500 } }} />
              )}
              {!['MOVE_SESSION', 'CHANGE_SLOT_FROM', 'CANCEL_SESSION'].includes(step.type) && <p className="mv-body-s">{t('Kept as proposed')}</p>}
            </fieldset>
          ))}
          <TextField required multiline minRows={2} label={t('Why is it proposed')} value={note} onChange={event => setNote(event.target.value)}
            slotProps={{ htmlInput: { maxLength: 1000 } }} />
          <TextField type="date" label={t('Answer by')} value={respondBy} helperText={t('Empty: no deadline')}
            slotProps={{ inputLabel: { shrink: true }, htmlInput: { min: isoDate() } }} onChange={event => setRespondBy(event.target.value)} />
          {error && <Alert severity="error">{error}</Alert>}
        </div>
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose}>{t('Close')}</Button>
        <Button variant="contained" onClick={() => void save()} disabled={busy || !note.trim() || !steps.length}>{t('Send amended proposal')}</Button>
      </DialogActions>
    </Dialog>
  )
}
