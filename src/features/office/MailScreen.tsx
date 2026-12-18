import { useState, type FormEvent } from 'react'
import { useTranslation } from 'react-i18next'
import Button from '@mui/material/Button'
import Dialog from '@mui/material/Dialog'
import DialogActions from '@mui/material/DialogActions'
import DialogContent from '@mui/material/DialogContent'
import DialogTitle from '@mui/material/DialogTitle'
import TextField from '@mui/material/TextField'
import OpenInNewIcon from '@mui/icons-material/OpenInNew'
import SettingsOutlined from '@mui/icons-material/SettingsOutlined'
import { useSession } from '@/lib/session'
import { holdsAny } from '@/lib/access'
import { RIGHTS } from '@/lib/rights'
import { successToast, toastApiError } from '@/lib/toast'
import { usableWebmailUrl, useSaveWebmail, useWebmail, validWebmailUrl } from './webmail'

/**
 * The Mail screen (COM-MAIL-001): the center's own webmail inside the application, with "Open in new tab" always at
 * hand for webmails that refuse to be framed (the browser shows them blank). Malisiova never reads or sends mail.
 */
export default function MailScreen() {
  const { t } = useTranslation()
  const { hasAuthority } = useSession()
  const webmail = useWebmail()
  const canEdit = webmail.data?.editable ?? holdsAny(RIGHTS.mailEdit, hasAuthority)
  const [settings, setSettings] = useState(false)
  // Only an https address is shown or framed; anything else counts as not set.
  const url = usableWebmailUrl(webmail.data?.webmailUrl)

  return (
    <section className="mv-page mv-mail">
      <header className="mv-page__header mv-program__header">
        <div>
          <h1 className="mv-heading-l">{t('Mail')}</h1>
          <p className="mv-body-s">{t('Mail help')}</p>
        </div>
        <div className="mv-mail__actions">
          {url && (
            <Button variant="contained" startIcon={<OpenInNewIcon />} href={url} target="_blank" rel="noopener noreferrer">
              {t('Open in new tab')}
            </Button>
          )}
          {canEdit && (
            <Button variant="outlined" startIcon={<SettingsOutlined />} onClick={() => setSettings(true)}>{t('Webmail address')}</Button>
          )}
        </div>
      </header>

      {webmail.isLoading && <p className="mv-body-s">{t('Loading…')}</p>}
      {webmail.isError && <p className="mv-body-s">{t('The mail settings could not be loaded')}</p>}
      {webmail.data && !url && (
        <div className="mv-card mv-card--border mv-card__body">
          <p className="mv-body">{t('No webmail address is set for this center yet.')}</p>
          {!canEdit && <p className="mv-body-s">{t('Ask an administrator to set it.')}</p>}
        </div>
      )}
      {url && (
        <>
          <p className="mv-body-s mv-mail__hint">{t('If the mail does not appear below, open it in a new tab.')}</p>
          <iframe className="mv-mail__frame" src={url} title={t('Center mail')}
            referrerPolicy="no-referrer" sandbox="allow-same-origin allow-scripts allow-forms allow-popups allow-popups-to-escape-sandbox allow-downloads" />
        </>
      )}
      {settings && <WebmailDialog current={webmail.data?.webmailUrl ?? null} onClose={() => setSettings(false)} />}
    </section>
  )
}

function WebmailDialog({ current, onClose }: { current: string | null, onClose: () => void }) {
  const { t } = useTranslation()
  const save = useSaveWebmail()
  const [value, setValue] = useState(current ?? '')
  const [tried, setTried] = useState(false)
  const invalid = !!value.trim() && !validWebmailUrl(value.trim())

  const submit = async (event: FormEvent) => {
    event.preventDefault()
    setTried(true)
    if (invalid) return
    try {
      await save.mutateAsync(value.trim() || null)
      successToast(t('Webmail address saved'))
      onClose()
    } catch (error) {
      toastApiError(error)
    }
  }

  return (
    <Dialog open onClose={onClose} fullWidth maxWidth="sm" slotProps={{ paper: { component: 'form', onSubmit: submit, noValidate: true } as object }}>
      <DialogTitle>{t('Webmail address')}</DialogTitle>
      <DialogContent sx={{ pt: '8px !important' }}>
        <TextField fullWidth autoFocus type="url" label={t('Address of the center webmail')} value={value}
          onChange={event => setValue(event.target.value)} placeholder="https://webmail.example.gr"
          error={tried && invalid} helperText={tried && invalid ? t('Enter an https address') : t('Leave empty to remove it')} />
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose}>{t('Cancel')}</Button>
        <Button type="submit" variant="contained" disabled={save.isPending}>{t('Save')}</Button>
      </DialogActions>
    </Dialog>
  )
}
