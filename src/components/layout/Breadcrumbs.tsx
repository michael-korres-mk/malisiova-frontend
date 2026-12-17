import { Link, useMatches } from '@tanstack/react-router'
import { useTranslation } from 'react-i18next'
import MuiBreadcrumbs from '@mui/material/Breadcrumbs'
import Typography from '@mui/material/Typography'
import NavigateNextIcon from '@mui/icons-material/NavigateNext'
import { useSession } from '@/lib/session'

/**
 * Home › current page. Titles come from each route's staticData.breadcrumb. `inline`: inside the wide page header
 * (beside the sidebar) instead of a band under the green bar.
 */
export default function Breadcrumbs({ inline = false }: { inline?: boolean }) {
  const { t } = useTranslation()
  const { isStaff } = useSession()
  const matches = useMatches()
  const home = isStaff ? '/admin' : '/guardian'
  const trail = matches.filter(match => match.staticData?.breadcrumb)
  const atHome = matches.some(match => match.staticData?.home)

  const trailNav = (
        <MuiBreadcrumbs separator={<NavigateNextIcon fontSize="small" />} aria-label={t('Breadcrumb')}>
          {atHome ? (
            <Typography color="text.secondary">{t('Home')}</Typography>
          ) : (
            <Link to={home} className="mv-link" style={{ textDecoration: 'none', color: 'inherit' }}>{t('Home')}</Link>
          )}
          {!atHome && trail.map((match, index) => (
            <Typography key={match.id} color={index === trail.length - 1 ? 'text.secondary' : 'text.primary'}>
              {t(match.staticData.breadcrumb!)}
            </Typography>
          ))}
        </MuiBreadcrumbs>
  )
  if (inline) return <div className="mv-breadcrumbs mv-breadcrumbs--inline">{trailNav}</div>
  return (
    <div className="mv-breadcrumbs">
      <div className="mv-header__container">{trailNav}</div>
    </div>
  )
}
