import { Link, useMatches } from '@tanstack/react-router'
import { useTranslation } from 'react-i18next'
import MuiBreadcrumbs from '@mui/material/Breadcrumbs'
import Typography from '@mui/material/Typography'
import NavigateNextIcon from '@mui/icons-material/NavigateNext'
import { useSession } from '@/lib/session'

/** Home › current page. Titles come from each route's staticData.breadcrumb. */
export default function Breadcrumbs() {
  const { t } = useTranslation()
  const { isStaff } = useSession()
  const matches = useMatches()
  const home = isStaff ? '/admin' : '/guardian'
  const trail = matches.filter(match => match.staticData?.breadcrumb)
  const atHome = matches.some(match => match.staticData?.home)

  return (
    <div className="mv-breadcrumbs">
      <div className="mv-header__container">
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
      </div>
    </div>
  )
}
