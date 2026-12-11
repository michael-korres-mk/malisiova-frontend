import { useTranslation } from 'react-i18next'
import VisibilityOutlinedIcon from '@mui/icons-material/VisibilityOutlined'
import LockOutlinedIcon from '@mui/icons-material/LockOutlined'
import { formatDate } from '@/lib/format'
import type { RecordData } from '@/components/records/types'

/** One evaluation in a card list; staff also see whether parents can read it. */
export default function EvaluationCard({ evaluation, staff }: { evaluation: RecordData; staff?: boolean }) {
  const { t } = useTranslation()
  return (
    <>
      {staff ? (
        <div className="mv-eval__meta">
          <strong>{evaluation.periodLabel}</strong>
          {evaluation.lesson && <span className="mv-light">· {evaluation.lesson}</span>}
          {evaluation.department && <span className="mv-light">· {evaluation.department}</span>}
          <span className="mv-light">· {formatDate(evaluation.evaluationDate)} · {evaluation.author}</span>
          <span className={`mv-status ${evaluation.sharedWithGuardians ? 'mv-status--info' : 'mv-status--neutral'}`}>
            {evaluation.sharedWithGuardians ? <VisibilityOutlinedIcon /> : <LockOutlinedIcon />}
            {evaluation.sharedWithGuardians ? t('Visible to parents') : t('Private')}
          </span>
        </div>
      ) : (
        <>
          <h2 className="mv-card__heading">
            {evaluation.periodLabel}
            {evaluation.lesson && <span className="mv-light"> · {evaluation.lesson}</span>}
          </h2>
          <p className="mv-body-s">{formatDate(evaluation.evaluationDate)} · {evaluation.author}</p>
        </>
      )}
      <p className="mv-body mv-eval__text">{evaluation.content}</p>
    </>
  )
}
