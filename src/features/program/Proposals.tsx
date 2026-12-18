import { useState } from 'react'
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
import { successToast } from '@/lib/toast'
import { formatDate, formatDateTime } from '@/lib/format'
import { useSession } from '@/lib/session'
import type { components } from '@/api/v1'
import { PROGRAM_KEY, type ViolationView } from './queries'
import { useAnsweredByMe, useAwaitingMe, useChanges, useMyProposals, violationsOf, type ChangeView } from './changes'
import Violations from './Violations'
import AmendDialog from './AmendDialog'
import { ANSWER_NAMES, CHANGE_STATUS_NAMES, CHANNEL_NAMES, STAGE_NAMES } from './texts'

type ResponseView = components['schemas']['ResponseView']

const STAGE_CLASS: Record<string, string> = { WAITING: 'mv-status--info', BLOCKED: 'mv-status--danger', READY: 'mv-status--success' }
const ANSWER_CLASS: Record<string, string> = { PENDING: 'mv-status--neutral', ACCEPTED: 'mv-status--success', DECLINED: 'mv-status--danger' }

/** Runs a request, refreshes everything the program shows and tells how it went. */
function useAction() {
  const { t } = useTranslation()
  const queryClient = useQueryClient()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [violations, setViolations] = useState<ViolationView[] | null>(null)
  const run = async (request: () => Promise<unknown>, message: string) => {
    setBusy(true)
    setError('')
    try {
      await request()
      await queryClient.invalidateQueries({ queryKey: [PROGRAM_KEY] })
      successToast(message)
      return true
    } catch (failure) {
      const found = violationsOf(failure)
      if (found?.length) setViolations(found)
      setError(apiErrorMessage(failure) || t('Something went wrong, please try again'))
      return false
    } finally {
      setBusy(false)
    }
  }
  return { busy, error, violations, run }
}

/**
 * Proposals of changes to the program (SCH-RES-001): those waiting for the reader's answer (a teacher's own, a
 * guardian's for each child), those answered and still open (the answer can be changed), the open ones for the
 * secretariat, and a teacher's own proposals. The secretariat
 * records answers given outside the app, finalizes a proposal once its teachers accepted, or withdraws it.
 */
export default function Proposals({ area = 'admin' }: { area?: 'admin' | 'guardian' }) {
  const { t } = useTranslation()
  const { hasAuthority } = useSession()
  const answers = hasAuthority('program_change_responses_edit') || hasAuthority('program_change_proposals_edit')
  const secretariat = area === 'admin' && hasAuthority('program_changes_view')
  const proposer = area === 'admin' && !secretariat && hasAuthority('program_change_proposals_edit')
  const awaiting = useAwaitingMe(answers)
  const open = useChanges('OPEN', secretariat)
  const mine = useMyProposals(proposer)
  // The secretariat sees every open proposal anyway; the others find the ones they answered here.
  const answered = useAnsweredByMe(answers && !secretariat)
  const waitingIds = new Set((awaiting.data ?? []).map(change => change.id))
  const mineIds = new Set((mine.data ?? []).map(change => change.id))
  const answeredOnly = (answered.data ?? []).filter(change => !mineIds.has(change.id))
  const loading = awaiting.isLoading || (secretariat && open.isLoading) || (proposer && mine.isLoading)
    || (answers && !secretariat && answered.isLoading)
  const empty = !awaiting.data?.length && !open.data?.length && !mine.data?.length && !answeredOnly.length

  return (
    <section className="mv-page mv-changes">
      <header className="mv-page__header">
        <div>
          <h1 className="mv-heading-l">{t('Program proposals')}</h1>
          <p className="mv-body-s">{area === 'guardian' ? t('Proposals help guardian') : t('Proposals help')}</p>
        </div>
      </header>
      {loading ? <p className="mv-body-s">{t('Loading…')}</p> : empty ? <p className="mv-body-s">{t('No proposals')}</p> : null}
      {!!awaiting.data?.length && (
        <section aria-label={t('Waiting for your answer')}>
          <h2 className="mv-heading-s">{t('Waiting for your answer')}</h2>
          <ol className="mv-changes__list">{awaiting.data.map(change => <ProposalCard key={change.id} change={change} />)}</ol>
        </section>
      )}
      {!secretariat && !!answeredOnly.length && (
        <section aria-label={t('Answered, still open')}>
          <h2 className="mv-heading-s">{t('Answered, still open')}</h2>
          <p className="mv-body-s">{t('Answered help')}</p>
          <ol className="mv-changes__list">{answeredOnly.map(change => <ProposalCard key={change.id} change={change} />)}</ol>
        </section>
      )}
      {secretariat && !!open.data?.length && (
        <section aria-label={t('Open proposals')}>
          <h2 className="mv-heading-s">{t('Open proposals')}</h2>
          <ol className="mv-changes__list">
            {open.data.filter(change => !waitingIds.has(change.id)).map(change => <ProposalCard key={change.id} change={change} />)}
          </ol>
        </section>
      )}
      {proposer && !!mine.data?.length && (
        <section aria-label={t('My proposals')}>
          <h2 className="mv-heading-s">{t('My proposals')}</h2>
          <ol className="mv-changes__list">
            {mine.data.filter(change => !waitingIds.has(change.id)).map(change => <ProposalCard key={change.id} change={change} />)}
          </ol>
        </section>
      )}
    </section>
  )
}

/** One proposal: why, what would change, the answers the reader may see and what the reader may do. */
function ProposalCard({ change }: { change: ChangeView }) {
  const { t } = useTranslation()
  const action = useAction()
  const [recording, setRecording] = useState<ResponseView | null>(null)
  const [finalizing, setFinalizing] = useState(false)
  const [withdrawing, setWithdrawing] = useState(false)
  const [amending, setAmending] = useState(false)
  const can = (name: string) => change.availableActions.includes(name)
  const counts = change.studentCounts
  const students = change.responses.filter(response => response.responderType === 'STUDENT')
  const teachers = change.responses.filter(response => response.responderType === 'TEACHER')
  // A guardian sees only their own children's answers; the rest as counts.
  const partial = counts && students.length < counts.accepted + counts.declined + counts.pending

  return (
    <li className="mv-card mv-card--border mv-changes__item" aria-label={t('Proposal {id}', { id: change.id })}>
      <div className="mv-changes__head">
        <span className="mv-heading-s">{change.note}</span>
        {change.status === 'OPEN' && change.stage
          ? <span className={`mv-status ${STAGE_CLASS[change.stage]}`}>{t(STAGE_NAMES[change.stage])}</span>
          : <span className="mv-status mv-status--neutral">{t(CHANGE_STATUS_NAMES[change.status])}</span>}
        <span className="mv-body-s mv-changes__number">#{change.id}</span>
      </div>
      <p className="mv-body-s">
        {t('Proposed by {name} on {date}', { name: change.createdBy.title, date: formatDateTime(change.createdAt) })}
        {change.respondBy && <> · <strong>{t('Answer by {date}', { date: formatDate(change.respondBy) })}</strong></>}
        {change.revision > 1 && <> · {t('Revised ({count})', { count: change.revision })}</>}
      </p>
      <ul className="mv-change__steps">
        {change.operations.map(step => (
          <li key={step.position}>
            <strong>{step.label}</strong>: {step.before} → {step.after}
            {step.timesChanged && <> <span className="mv-status mv-status--warning">{t('New hours: {change}', { change: step.timesChanged })}</span></>}
          </li>
        ))}
      </ul>
      {change.violations.length > 0 && <Violations violations={change.violations} />}

      <table className="mv-proposal__answers">
        <tbody>
          {[...teachers, ...students].map(response => (
            <AnswerRow key={response.id} change={change} response={response} canRecord={can('recordResponse')} onRecord={() => setRecording(response)} />
          ))}
        </tbody>
      </table>
      {counts && (partial || students.length > 3) && (
        <p className="mv-body-s">
          {t('Students: {accepted} accepted, {declined} declined, {pending} without an answer', { ...counts })}
        </p>
      )}
      {change.finalizeReason && <p className="mv-body-s">{t('Finalized despite answers')}: {change.finalizeReason}</p>}
      {change.closedBy && change.closedAt && (
        <p className="mv-body-s">{t(CHANGE_STATUS_NAMES[change.status])}: {change.closedBy.title}, {formatDateTime(change.closedAt)}</p>
      )}

      {(can('finalize') || can('withdraw') || can('amend')) && (
        <div className="mv-changes__foot">
          {can('amend') && change.proposedSteps && <Button size="small" onClick={() => setAmending(true)}>{t('Amend')}</Button>}
          {can('withdraw') && !withdrawing && <Button size="small" color="error" onClick={() => setWithdrawing(true)}>{t('Withdraw')}</Button>}
          {withdrawing && (
            <Button size="small" color="error" variant="contained" disabled={action.busy}
              onClick={() => void action.run(() => api.post(`v1/program/changes/${change.id}/withdraw`), t('The proposal was withdrawn'))}>
              {t('Withdraw this proposal')}
            </Button>
          )}
          {can('finalize') && <Button size="small" variant="contained" onClick={() => setFinalizing(true)}>{t('Finalize')}</Button>}
        </div>
      )}
      {!can('finalize') && change.status === 'OPEN' && can('recordResponse') && (
        <p className="mv-body-s">{t('It can be finalized once its teachers accept')}</p>
      )}
      {action.error && <Alert severity="error">{action.error}</Alert>}
      {recording && <RecordDialog change={change} response={recording} onClose={() => setRecording(null)} />}
      {amending && <AmendDialog change={change} onClose={() => setAmending(false)} />}
      {finalizing && <FinalizeDialog change={change} onClose={() => setFinalizing(false)} />}
    </li>
  )
}

/** One person's answer; the reader's own (or their child's) can be given or changed here. */
function AnswerRow({ change, response, canRecord, onRecord }: { change: ChangeView; response: ResponseView; canRecord: boolean; onRecord: () => void }) {
  const { t } = useTranslation()
  const action = useAction()
  const [comment, setComment] = useState(response.comment ?? '')
  const answer = (value: 'ACCEPTED' | 'DECLINED') => action.run(() => api.put(`v1/program/changes/${change.id}/responses/mine`, {
    answer: value, comment: comment.trim() || null, studentId: response.responderType === 'STUDENT' ? response.person.id : null,
  }), value === 'ACCEPTED' ? t('You accepted the change') : t('You declined the change'))
  const how = response.channel && response.channel !== 'APP'
    ? `${t(CHANNEL_NAMES[response.channel])}${response.answeredBy ? `, ${t('recorded by {name}', { name: response.answeredBy.title })}` : ''}`
    : response.answeredBy && response.responderType === 'STUDENT' ? response.answeredBy.title : ''

  return (
    <tr>
      <th scope="row">
        {response.person.title}
        <span className="mv-body-s"> ({response.responderType === 'TEACHER' ? t('teacher') : t('student')})</span>
      </th>
      <td>
        <span className={`mv-status ${ANSWER_CLASS[response.answer]}`}>{t(ANSWER_NAMES[response.answer])}</span>
        {how && <span className="mv-body-s"> · {how}</span>}
        {response.comment && <span className="mv-body-s"> · «{response.comment}»</span>}
      </td>
      <td className="mv-proposal__act">
        {response.mine && change.status === 'OPEN' && (
          <div className="mv-proposal__respond">
            <TextField size="small" label={t('Comment')} value={comment} onChange={event => setComment(event.target.value)}
              inputProps={{ maxLength: 500 }} />
            <Button size="small" variant={response.answer === 'ACCEPTED' ? 'contained' : 'outlined'} disabled={action.busy}
              onClick={() => void answer('ACCEPTED')}>{t('Accept')}</Button>
            <Button size="small" color="error" variant={response.answer === 'DECLINED' ? 'contained' : 'outlined'} disabled={action.busy}
              onClick={() => void answer('DECLINED')}>{t('Decline')}</Button>
          </div>
        )}
        {canRecord && !response.mine && <Button size="small" onClick={onRecord}>{t('Record answer')}</Button>}
        {action.error && <Alert severity="error">{action.error}</Alert>}
      </td>
    </tr>
  )
}

/** The secretariat records an answer given by phone, in person or another way; the person is told. */
function RecordDialog({ change, response, onClose }: { change: ChangeView; response: ResponseView; onClose: () => void }) {
  const { t } = useTranslation()
  const action = useAction()
  const [answer, setAnswer] = useState(response.answer === 'PENDING' ? 'ACCEPTED' : response.answer)
  const [channel, setChannel] = useState('PHONE')
  const [comment, setComment] = useState('')
  const save = async () => {
    if (await action.run(() => api.put(`v1/program/changes/${change.id}/responses/${response.id}`, { answer, channel, comment: comment.trim() || null }),
      t('The answer was recorded'))) onClose()
  }
  return (
    <Dialog open onClose={onClose} fullWidth maxWidth="xs" aria-labelledby="record-dialog-title">
      <DialogTitle id="record-dialog-title">{t('Answer of {name}', { name: response.person.title })}</DialogTitle>
      <DialogContent>
        <div className="mv-slot-form">
          <TextField select label={t('Answer')} value={answer} onChange={event => setAnswer(event.target.value as typeof answer)}>
            {(['ACCEPTED', 'DECLINED', 'PENDING'] as const).map(value => <MenuItem key={value} value={value}>{t(ANSWER_NAMES[value])}</MenuItem>)}
          </TextField>
          <TextField select label={t('Given')} value={channel} onChange={event => setChannel(event.target.value)}>
            {(['PHONE', 'IN_PERSON', 'OTHER'] as const).map(value => <MenuItem key={value} value={value}>{t(CHANNEL_NAMES[value])}</MenuItem>)}
          </TextField>
          <TextField label={t('Comment')} value={comment} onChange={event => setComment(event.target.value)} inputProps={{ maxLength: 500 }} />
          {action.error && <Alert severity="error">{action.error}</Alert>}
        </div>
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose}>{t('Close')}</Button>
        <Button variant="contained" onClick={() => void save()} disabled={action.busy}>{t('Save')}</Button>
      </DialogActions>
    </Dialog>
  )
}

/**
 * Applying a proposal like a direct change: a reason when some students did not accept, another when the result has
 * hard conflicts; those affected are told as with any change.
 */
function FinalizeDialog({ change, onClose }: { change: ChangeView; onClose: () => void }) {
  const { t } = useTranslation()
  const action = useAction()
  const [reason, setReason] = useState('')
  const [overrideReason, setOverrideReason] = useState('')
  const [notify, setNotify] = useState(true)
  const [sendNow, setSendNow] = useState(false)
  const counts = change.studentCounts
  const notAll = !!counts && counts.declined + counts.pending > 0
  const violations = action.violations ?? change.violations
  const hard = violations.some(violation => violation.severity === 'HARD')
  const finalize = async () => {
    if (await action.run(() => api.post(`v1/program/changes/${change.id}/finalize`, {
      reason: reason.trim() || null, overrideReason: overrideReason.trim() || null, notifyPeople: notify, sendNow: notify && sendNow,
    }), t('The change was applied'))) onClose()
  }
  return (
    <Dialog open onClose={onClose} fullWidth maxWidth="sm" aria-labelledby="finalize-dialog-title">
      <DialogTitle id="finalize-dialog-title">{t('Finalize proposal {id}', { id: change.id })}</DialogTitle>
      <DialogContent>
        <div className="mv-slot-form">
          <p className="mv-body-m">{t('Finalize help')}</p>
          {counts && <p className="mv-body-s">{t('Students: {accepted} accepted, {declined} declined, {pending} without an answer', { ...counts })}</p>}
          {violations.length > 0 && <Violations violations={violations} />}
          {notAll && (
            <TextField required multiline minRows={2} label={t('Why apply it although not every student accepted')} value={reason}
              onChange={event => setReason(event.target.value)} inputProps={{ maxLength: 1000 }} />
          )}
          {hard && (
            <TextField required multiline minRows={2} label={t('Why apply it despite the conflicts')} value={overrideReason}
              onChange={event => setOverrideReason(event.target.value)} inputProps={{ maxLength: 1000 }} />
          )}
          <FormControlLabel control={<Checkbox checked={notify} onChange={event => setNotify(event.target.checked)} />} label={t('Tell those affected')} />
          {notify && (
            <FormControlLabel control={<Checkbox checked={sendNow} onChange={event => setSendNow(event.target.checked)} />}
              label={t('Send now instead of after the short wait')} />
          )}
          {action.error && <Alert severity="error">{action.error}</Alert>}
        </div>
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose}>{t('Close')}</Button>
        <Button variant="contained" onClick={() => void finalize()}
          disabled={action.busy || (notAll && !reason.trim()) || (hard && !overrideReason.trim())}>{t('Apply change')}</Button>
      </DialogActions>
    </Dialog>
  )
}
