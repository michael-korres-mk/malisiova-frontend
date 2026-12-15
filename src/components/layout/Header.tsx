import { useState } from 'react'
import { Link, useRouterState } from '@tanstack/react-router'
import { useTranslation } from 'react-i18next'
import Drawer from '@mui/material/Drawer'
import IconButton from '@mui/material/IconButton'
import Menu from '@mui/material/Menu'
import ButtonBase from '@mui/material/ButtonBase'
import Divider from '@mui/material/Divider'
import ToggleButton from '@mui/material/ToggleButton'
import ToggleButtonGroup from '@mui/material/ToggleButtonGroup'
import useMediaQuery from '@mui/material/useMediaQuery'
import MenuIcon from '@mui/icons-material/Menu'
import CloseIcon from '@mui/icons-material/Close'
import PersonIcon from '@mui/icons-material/Person'
import ExpandMoreIcon from '@mui/icons-material/ExpandMore'
import LogoutIcon from '@mui/icons-material/Logout'
import logo from '@/assets/images/malisiova-logo.png' // white on transparent: for the green bar only
import { GUARDIAN_NAV, STAFF_NAV, allowedNav, isNavActive } from '@/lib/navigation'
import { useSession } from '@/lib/session'
import { useCurrentSchoolYear } from '@/features/organization/queries'
import { setLanguage, type Language } from '@/lib/i18n'
import { logout } from '@/lib/keycloak'
import { theme } from '@/lib/theme'
import CenterPicker from './CenterPicker'

/**
 * Navigation bar: logo, the user's sections (inline on wide screens; in a left drawer below that), the center (for
 * staff at more than one), the school year and an account menu (who is signed in, language, sign out).
 */
export default function Header() {
  const { t, i18n } = useTranslation()
  const { profile, isStaff, isGuardian, hasAuthority } = useSession()
  const pathname = useRouterState({ select: state => state.location.pathname })
  const [drawerOpen, setDrawerOpen] = useState(false)
  const [menuAnchor, setMenuAnchor] = useState<HTMLElement | null>(null)
  const currentYear = useCurrentSchoolYear(!!profile).data

  const items = allowedNav(isStaff ? STAFF_NAV : isGuardian ? GUARDIAN_NAV : [], hasAuthority)
  // Sections fit on the bar from 1280px (staff, six sections) or 1536px (parents, seven); below, a drawer.
  const wide = useMediaQuery(theme.breakpoints.up(items.length > 6 ? 'xl' : 'lg'))
  const home = items[0]?.to ?? '/'
  const fullName = [profile?.firstName, profile?.lastName].filter(Boolean).join(' ')
  const initials = [profile?.firstName, profile?.lastName].map(name => name?.trim().charAt(0) ?? '').join('').toUpperCase()
  const avatar = (soft = false) => (
    <span className={soft ? 'mv-avatar mv-avatar--soft' : 'mv-avatar'} aria-hidden="true">
      {initials || <PersonIcon fontSize="small" />}
    </span>
  )

  return (
    <>
      <header className="mv-header">
        <div className="mv-header__container mv-appbar">
          {!wide && (
            <IconButton
              aria-label={t('Open menu')}
              aria-expanded={drawerOpen}
              aria-controls="mv-nav-drawer"
              onClick={() => setDrawerOpen(true)}
              sx={{ color: 'common.white', width: 44, height: 44 }}
            >
              <MenuIcon />
            </IconButton>
          )}

          <Link to={home} className="mv-header-logo">
            <img src={logo} alt="Malisiova" height={48} />
          </Link>

          {wide && (
            <nav className="mv-appbar__nav" aria-label={t('Main menu')}>
              {items.map(item => {
                const active = isNavActive(item, pathname)
                return (
                  <Link
                    key={item.to}
                    to={item.to}
                    className={active ? 'mv-appbar__link is-active' : 'mv-appbar__link'}
                    aria-current={active ? 'page' : undefined}
                  >
                    {t(item.title)}
                  </Link>
                )
              })}
            </nav>
          )}

          {currentYear && (
            <span className="mv-appbar__year">
              <span className="mv-visually-hidden">{t('School Year')}: </span>
              {currentYear.title}
            </span>
          )}

          <CenterPicker home={home} />

          <ButtonBase
            aria-label={t('Account menu')}
            aria-haspopup="menu"
            onClick={event => setMenuAnchor(event.currentTarget)}
            sx={{ ml: 0.5, p: '4px 6px 4px 4px', minHeight: 44, borderRadius: 999, color: 'common.white', gap: 0.5,
              '&:hover': { backgroundColor: 'rgba(255,255,255,0.12)' } }}
          >
            {avatar()}
            <ExpandMoreIcon fontSize="small" />
          </ButtonBase>
        </div>
      </header>

      <Menu
        anchorEl={menuAnchor}
        open={!!menuAnchor}
        onClose={() => setMenuAnchor(null)}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}
        transformOrigin={{ vertical: 'top', horizontal: 'right' }}
        slotProps={{ paper: { sx: { mt: 1, minWidth: 264, borderRadius: '12px', border: 1, borderColor: 'divider',
          boxShadow: '0 8px 24px rgba(22, 38, 29, 0.14)', p: 1 } } }}
        MenuListProps={{ disablePadding: true }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '8px 8px 12px' }}>
          {avatar(true)}
          <div>
            <div style={{ fontWeight: 700 }}>{fullName || t('Account')}</div>
            <div className="mv-body-s" style={{ margin: 0 }}>{t(isStaff ? 'Staff' : isGuardian ? 'Guardian' : '')}</div>
          </div>
        </div>
        <Divider />
        <div style={{ padding: '12px 8px' }}>
          <div className="mv-body-s" style={{ fontWeight: 600, marginBottom: 8 }}>{t('Language')}</div>
          <ToggleButtonGroup
            exclusive
            fullWidth
            size="small"
            color="primary"
            value={i18n.language}
            aria-label={t('Language')}
            onChange={(_, value: Language | null) => value && setLanguage(value)}
          >
            <ToggleButton value="el">Ελληνικά</ToggleButton>
            <ToggleButton value="en">English</ToggleButton>
          </ToggleButtonGroup>
        </div>
        <Divider />
        <ButtonBase
          onClick={() => logout()}
          sx={{ width: '100%', justifyContent: 'flex-start', gap: 1.5, minHeight: 44, mt: 1, px: 1, borderRadius: 1,
            color: 'error.main', fontWeight: 600, '&:hover': { backgroundColor: '#fdecea' } }}
        >
          <LogoutIcon fontSize="small" />
          {t('Logout')}
        </ButtonBase>
      </Menu>

      {!wide && (
        <Drawer id="mv-nav-drawer" anchor="left" open={drawerOpen} onClose={() => setDrawerOpen(false)}
          slotProps={{ paper: { sx: { width: 288 } } }}>
          <div className="mv-drawer__head">
            <img src={logo} alt="Malisiova" height={44} className="mv-drawer__logo" />
            <IconButton aria-label={t('Close')} onClick={() => setDrawerOpen(false)} sx={{ color: 'common.white' }}>
              <CloseIcon />
            </IconButton>
          </div>
          <nav className="mv-drawer__nav" aria-label={t('Main menu')}>
            {items.map(item => {
              const active = isNavActive(item, pathname)
              const Icon = item.icon
              return (
                <Link
                  key={item.to}
                  to={item.to}
                  className={active ? 'mv-drawer__link is-active' : 'mv-drawer__link'}
                  aria-current={active ? 'page' : undefined}
                  onClick={() => setDrawerOpen(false)}
                >
                  <Icon fontSize="small" />
                  {t(item.title)}
                </Link>
              )
            })}
          </nav>
        </Drawer>
      )}
    </>
  )
}
