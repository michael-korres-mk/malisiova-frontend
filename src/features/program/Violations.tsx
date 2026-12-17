import { useTranslation } from 'react-i18next'
import type { ViolationView } from './queries'

/** The checker's findings: hard ones first, each with its own text; meaning never rests on color alone. */
export default function Violations({ violations }: { violations: ViolationView[] | null }) {
  const { t } = useTranslation()
  if (violations == null) return <p className="mv-body-s">{t('Checking…')}</p>
  if (!violations.length) return <p className="mv-status mv-status--success">{t('No conflicts')}</p>
  const sorted = [...violations].sort((a, b) => (a.severity === b.severity ? 0 : a.severity === 'HARD' ? -1 : 1))
  return (
    <ul className="mv-violations" aria-label={t('Conflicts')}>
      {sorted.map((violation, index) => (
        <li key={`${violation.code}-${index}`} className={`mv-status ${violation.severity === 'HARD' ? 'mv-status--danger' : 'mv-status--warning'}`}>
          <strong>{violation.severity === 'HARD' ? t('Conflict') : t('Hint')}:</strong> {violation.message}
        </li>
      ))}
    </ul>
  )
}
