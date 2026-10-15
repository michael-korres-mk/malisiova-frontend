import { Link } from '@tanstack/react-router'
import { useTranslation } from 'react-i18next'
import ArrowBackIosNewIcon from '@mui/icons-material/ArrowBackIosNew'
import type { LinkTarget } from '@/lib/links'

/** "Back" link above a page, to its list or dashboard. */
export default function BackLink(target: LinkTarget) {
  const { t } = useTranslation()
  return (
    <Link {...target} className="mv-back-link">
      <ArrowBackIosNewIcon sx={{ fontSize: 14 }} />
      {t('Back')}
    </Link>
  )
}
