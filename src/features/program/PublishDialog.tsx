import { useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import type { AxiosError } from 'axios'
import Alert from '@mui/material/Alert'
import Button from '@mui/material/Button'
import Dialog from '@mui/material/Dialog'
import DialogActions from '@mui/material/DialogActions'
import DialogContent from '@mui/material/DialogContent'
import DialogTitle from '@mui/material/DialogTitle'
import TextField from '@mui/material/TextField'
import api, { apiErrorMessage } from '@/lib/api'
import { successToast } from '@/lib/toast'
import { PROGRAM_KEY, type PublicationView, type ViolationView } from './queries'
import Violations from './Violations'

/**
 * Publishing the program once (SCH-PUB-001): dated lessons are created and teachers and guardians are told. With hard
 * conflicts a written reason is needed, which is kept (SCH-CHK-001).
 */
export default function PublishDialog({ publication, onClose }: { publication: PublicationView; onClose: () => void }) {
  const { t } = useTranslation()
  const queryClient = useQueryClient()
  const [reason, setReason] = useState('')
  const [violations, setViolations] = useState<ViolationView[] | null>(null)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const hard = publication.slotsWithHardConflicts > 0 || !!violations?.some(violation => violation.severity === 'HARD')

  const publish = async () => {
    setBusy(true)
    setError('')
    try {
      await api.post('v1/program/publish', { schoolYearId: publication.schoolYear.id, overrideReason: reason.trim() || null })
      await queryClient.invalidateQueries({ queryKey: [PROGRAM_KEY] })
      successToast(t('The program was published'))
      onClose()
    } catch (failure) {
      const found = (failure as AxiosError<{ violations?: ViolationView[] }>).response?.data?.violations
      if (found?.length) setViolations(found)
      setError(apiErrorMessage(failure) || t('Something went wrong, please try again'))
    } finally {
      setBusy(false)
    }
  }

  return (
    <Dialog open onClose={onClose} fullWidth maxWidth="sm" aria-labelledby="publish-dialog-title">
      <DialogTitle id="publish-dialog-title">{t('Publish the program')}</DialogTitle>
      <DialogContent>
        <p className="mv-body-m">{t('Publish help')}</p>
        <p className="mv-body-s">
          {t('Lines with conflicts')}: {publication.slotsWithHardConflicts} · {t('Lines with hints only')}: {publication.slotsWithSoftConflicts}
        </p>
        {violations && <Violations violations={violations} />}
        {hard && (
          <TextField fullWidth multiline minRows={2} margin="dense" required label={t('Why publish despite the conflicts')}
            value={reason} onChange={event => setReason(event.target.value)} inputProps={{ maxLength: 1000 }} />
        )}
        {error && <Alert severity="error" sx={{ mt: 1 }}>{error}</Alert>}
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose}>{t('Cancel')}</Button>
        <Button variant="contained" onClick={() => void publish()} disabled={busy || (hard && !reason.trim())}>{t('Publish')}</Button>
      </DialogActions>
    </Dialog>
  )
}
