import { useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { useNavigate, useSearch } from '@tanstack/react-router'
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
import { successToast } from '@/lib/toast'
import { formatDateTime, formatDate } from '@/lib/format'
import { useSession } from '@/lib/session'
import { PROGRAM_KEY, type ViolationView } from './queries'
import type { components } from '@/api/v1'
import { useChanges, usePendingNotices, violationsOf, type ChangeStatus, type ChangeView, type PendingNoticeView } from './changes'
import { changesSearchSchema } from './search'
import Violations from './Violations'
import { CHANGE_STATUS_NAMES, OPERATION_NAMES } from './texts'

const STATUSES: ChangeStatus[] = ['APPLIED', 'REVERTED', 'OPEN', 'WITHDRAWN']

/**
 * The history of changes to the published program (SCH-CHG-001), newest first, each with its steps as before and
 * after, who made it and how many were told; a change can be undone as a new change. Above it, the notices still
 * waiting to go out (decision 71), which can be sent at once.
 */
export default function ChangeHistory() {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const { hasAuthority } = useSession()
  const canChange = hasAuthority('program_changes_edit')
  const search = changesSearchSchema.parse(useSearch({ strict: false }))
  const changes = useChanges(search.status)
  const notices = usePendingNotices()
  const [undoing, setUndoing] = useState<ChangeView | null>(null)

  return (
    <section className="mv-page mv-changes">
      <header className="mv-page__header">
        <div>
          <h1 className="mv-heading-l">{t('Program changes')}</h1>
          <p className="mv-body-s">{t('Program changes help')}</p>
        </div>
        <Button onClick={() => navigate({ to: '/admin/program' })}>{t('Program')}</Button>
      </header>

      <PendingNotices notices={notices.data ?? []} canSend={canChange} />

      <div className="mv-program__toolbar">
        <TextField select size="small" label={t('State')} value={search.status ?? ''} sx={{ minWidth: 200 }}
          slotProps={{ select: { displayEmpty: true }, inputLabel: { shrink: true } }}
          onChange={event => navigate({ to: '/admin/program-changes', search: { status: (event.target.value || undefined) as ChangeStatus | undefined }, replace: true })}>
          <MenuItem value="">{t('All')}</MenuItem>
          {STATUSES.map(status => <MenuItem key={status} value={status}>{t(CHANGE_STATUS_NAMES[status])}</MenuItem>)}
        </TextField>
      </div>

      {changes.isLoading ? <p className="mv-body-s">{t('Loading…')}</p>
        : changes.error ? <p className="mv-body-s">{t('The changes could not be loaded')}</p>
          : !changes.data?.length ? <p className="mv-body-s">{t('No changes yet')}</p> : (
            <ol className="mv-changes__list">
              {changes.data.map(change => (
                <li key={change.id} className="mv-card mv-card--border mv-changes__item">
                  <div className="mv-changes__head">
                    <span className="mv-heading-s">{formatDateTime(change.createdAt)}</span>
                    <span className="mv-body-s">{change.createdBy.title}</span>
                    <span className="mv-body-s">{change.mode === 'RESPONSES' ? t('Proposal') : t('Direct change')}</span>
                    <span className={`mv-status ${change.status === 'APPLIED' ? 'mv-status--success' : change.status === 'OPEN' ? 'mv-status--info' : 'mv-status--neutral'}`}>
                      {t(CHANGE_STATUS_NAMES[change.status])}
                    </span>
                    {change.revertsId && <span className="mv-body-s">{t('Undoes change {id}', { id: change.revertsId })}</span>}
                    <span className="mv-body-s mv-changes__number">#{change.id}</span>
                  </div>
                  <Steps change={change} />
                  {change.relatedIds.length > 0 && (
                    <p className="mv-body-s">{t('Goes with changes {ids} of other school years', { ids: change.relatedIds.map(id => `#${id}`).join(', ') })}</p>
                  )}
                  {change.note && <p className="mv-body-s">{t('Note')}: {change.note}</p>}
                  {change.overrideReason && <p className="mv-body-s">{t('Applied despite conflicts')}: {change.overrideReason}</p>}
                  <div className="mv-changes__foot">
                    <span className="mv-body-s">{t('Notice recipients')}: {change.notified}</span>
                    {change.availableActions.includes('revert') && canChange && (
                      <Button size="small" onClick={() => setUndoing(change)}>{t('Undo')}</Button>
                    )}
                  </div>
                </li>
              ))}
            </ol>
          )}
      {undoing && <UndoDialog change={undoing} onClose={() => setUndoing(null)} />}
    </section>
  )
}

type OperationView = components['schemas']['OperationView']

/** A change's steps: those it came with (the first 50), the rest read on demand (a change of the hours may have hundreds). */
function Steps({ change }: { change: ChangeView }) {
  const { t } = useTranslation()
  const [all, setAll] = useState<OperationView[] | null>(null)
  const [error, setError] = useState('')
  const more = change.stepCount - change.operations.length
  const load = async () => {
    setError('')
    try {
      const steps: OperationView[] = []
      for (let page = 0; steps.length < change.stepCount; page++) {
        const { data } = await api.get<OperationView[]>(`v1/program/changes/${change.id}/steps`, { params: { page, size: 200 } })
        if (!data.length) break
        steps.push(...data)
      }
      setAll(steps)
    } catch (failure) {
      setError(apiErrorMessage(failure) || t('Something went wrong, please try again'))
    }
  }
  return (
    <>
      <ul className="mv-change__steps">
        {(all ?? change.operations).map(step => (
          <li key={step.position}>
            <strong>{t(OPERATION_NAMES[step.type] ?? step.type)}</strong> · {step.label}: {step.before} → {step.after}
          </li>
        ))}
      </ul>
      {!all && more > 0 && <Button size="small" onClick={() => void load()}>{t('Show {count} more steps', { count: more })}</Button>}
      {error && <Alert severity="error">{error}</Alert>}
    </>
  )
}

/** Notices waiting to go out: each one person and one lesson, as it was and as it is now. */
function PendingNotices({ notices, canSend }: { notices: PendingNoticeView[]; canSend: boolean }) {
  const { t } = useTranslation()
  const queryClient = useQueryClient()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  if (!notices.length) return null

  const send = async () => {
    setBusy(true)
    setError('')
    try {
      const { data } = await api.post<{ notifications: number }>('v1/program/notices/send')
      await queryClient.invalidateQueries({ queryKey: [PROGRAM_KEY] })
      successToast(t('Notices sent: {count}', { count: data.notifications }))
    } catch (failure) {
      setError(apiErrorMessage(failure) || t('Something went wrong, please try again'))
    } finally {
      setBusy(false)
    }
  }

  return (
    <section className="mv-card mv-card--border mv-changes__notices" aria-label={t('Notices waiting to go out')}>
      <div className="mv-changes__head">
        <h2 className="mv-heading-s">{t('Notices waiting to go out')} ({notices.length})</h2>
        {canSend && <Button size="small" variant="outlined" onClick={() => void send()} disabled={busy}>{t('Send now')}</Button>}
      </div>
      <p className="mv-body-s">{t('Notices help')}</p>
      <ul className="mv-change__steps">
        {notices.map(notice => (
          <li key={notice.id}>
            <strong>{notice.recipient.title}</strong> · {notice.label} ({formatDate(notice.lessonDate)}): {notice.before} → {notice.after}
            {' · '}{notice.digest ? t('with the daily digest') : t('goes out at {time}', { time: formatDateTime(notice.dueAt).slice(11) })}
          </li>
        ))}
      </ul>
      {error && <Alert severity="error">{error}</Alert>}
    </section>
  )
}

/** Undoing a change, as a new change checked like any other (a reason when the undo has hard conflicts). */
function UndoDialog({ change, onClose }: { change: ChangeView; onClose: () => void }) {
  const { t } = useTranslation()
  const queryClient = useQueryClient()
  const [notify, setNotify] = useState(true)
  const [reason, setReason] = useState('')
  const [violations, setViolations] = useState<ViolationView[] | null>(null)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const hard = !!violations?.some(violation => violation.severity === 'HARD')

  const undo = async () => {
    setBusy(true)
    setError('')
    try {
      await api.post(`v1/program/changes/${change.id}/revert`, { overrideReason: reason.trim() || null, notifyPeople: notify })
      await queryClient.invalidateQueries({ queryKey: [PROGRAM_KEY] })
      successToast(t('The change was undone'))
      onClose()
    } catch (failure) {
      const found = violationsOf(failure)
      if (found?.length) setViolations(found)
      setError(apiErrorMessage(failure) || t('Something went wrong, please try again'))
    } finally {
      setBusy(false)
    }
  }

  return (
    <Dialog open onClose={onClose} fullWidth maxWidth="sm" aria-labelledby="undo-dialog-title">
      <DialogTitle id="undo-dialog-title">{t('Undo change {id}', { id: change.id })}</DialogTitle>
      <DialogContent>
        <p className="mv-body-m">{t('Undo help')}</p>
        {change.hourTimingId != null && (
          <p className="mv-body-s">{t('Undo hours help')}{change.relatedIds.length > 0 && ` ${t('It undoes changes {ids} too', { ids: change.relatedIds.map(id => `#${id}`).join(', ') })}`}</p>
        )}
        <ul className="mv-change__steps">
          {change.operations.map(step => <li key={step.position}>{step.label}: {step.after} → {step.before}</li>)}
        </ul>
        {violations && <Violations violations={violations} />}
        {hard && (
          <TextField fullWidth required multiline minRows={2} margin="dense" label={t('Why undo it despite the conflicts')}
            value={reason} onChange={event => setReason(event.target.value)} inputProps={{ maxLength: 1000 }} />
        )}
        <FormControlLabel control={<Checkbox checked={notify} onChange={event => setNotify(event.target.checked)} />} label={t('Tell those affected')} />
        {error && <Alert severity="error">{error}</Alert>}
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose}>{t('Close')}</Button>
        <Button variant="contained" onClick={() => void undo()} disabled={busy || (hard && !reason.trim())}>{t('Undo')}</Button>
      </DialogActions>
    </Dialog>
  )
}
