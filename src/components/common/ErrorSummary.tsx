import { useTranslation } from 'react-i18next'

/** A problem the user has to deal with (failed save, invalid form), announced to screen readers. */
export default function ErrorSummary({ message }: { message?: string }) {
  const { t } = useTranslation()
  if (!message) return null
  return (
    <div className="mv-error-summary" role="alert">
      <h3>{t('There was a problem')}</h3>
      <div className="mv-body" style={{ margin: 0 }}>{message}</div>
    </div>
  )
}
