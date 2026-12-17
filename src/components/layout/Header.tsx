import { useState } from 'react'
import { Link } from '@tanstack/react-router'
import { useTranslation } from 'react-i18next'
import Drawer from '@mui/material/Drawer'
import IconButton from '@mui/material/IconButton'
import Menu from '@mui/material/Menu'
import ButtonBase from '@mui/material/ButtonBase'
import Divider from '@mui/material/Divider'
import ToggleButton from '@mui/material/ToggleButton'
import ToggleButtonGroup from '@mui/material/ToggleButtonGroup'
import MenuIcon from '@mui/icons-material/Menu'
import CloseIcon from '@mui/icons-material/Close'
import PersonIcon from '@mui/icons-material/Person'
import ExpandMoreIcon from '@mui/icons-material/ExpandMore'
import LogoutIcon from '@mui/icons-material/Logout'
import logo from '@/assets/images/malisiova-logo.png' // white on transparent: for the green bar only
import { useSession } from '@/lib/session'
import { useCurrentSchoolYear } from '@/features/organization/queries'
import { setLanguage, type Language } from '@/lib/i18n'
import { logout } from '@/lib/keycloak'
import CenterPicker from './CenterPicker'
import Breadcrumbs from './Breadcrumbs'
import { NavList, SidebarFooter, SidebarSearch } from './Sidebar'
import { useNav } from './layout'

function LanguageToggle({ fullWidth = false }: { fullWidth?: boolean }) {
  const { t, i18n } = useTranslation()
  return (
    <ToggleButtonGroup
      exclusive
      fullWidth={fullWidth}
      size="small"
      color="primary"
      value={i18n.language}
      aria-label={t('Language')}
      onChange={(_, value: Language | null) => value && setLanguage(value)}
      sx={{ '& .MuiToggleButton-root': { minHeight: 44, px: 1.5, textTransform: 'none' } }}
    >
      <ToggleButton value="el">Ελληνικά</ToggleButton>
      <ToggleButton value="en">English</ToggleButton>
    </ToggleButtonGroup>
  )
}

/** Who is signed in, the language (narrow screens only: wide ones show it in the page header) and sign out. */
function AccountMenu({ tone, withLanguage }: { tone: 'onBrand' | 'onLight', withLanguage: boolean }) {
  const { t } = useTranslation()
  const { profile, isStaff, isGuardian } = useSession()
  const [anchor, setAnchor] = useState<HTMLElement | null>(null)
  const fullName = [profile?.firstName, profile?.lastName].filter(Boolean).join(' ')
  const initials = [profile?.firstName, profile?.lastName].map(name => name?.trim().charAt(0) ?? '').join('').toUpperCase()
  const avatar = (className: string) => (
    <span className={className} aria-hidden="true">{initials || <PersonIcon fontSize="small" />}</span>
  )
  const onBrand = tone === 'onBrand'

  return (
    <>
      <ButtonBase
        aria-label={t('Account menu')}
        aria-haspopup="menu"
        onClick={event => setAnchor(event.currentTarget)}
        sx={{ ml: 0.5, p: '4px 6px 4px 4px', minHeight: 44, borderRadius: 999, gap: 0.5,
          color: onBrand ? 'common.white' : 'text.primary',
          '&:hover': { backgroundColor: onBrand ? 'rgba(255,255,255,0.12)' : 'action.hover' } }}
      >
        {avatar(onBrand ? 'mv-avatar' : 'mv-avatar mv-avatar--brand')}
        <ExpandMoreIcon fontSize="small" />
      </ButtonBase>

      <Menu
        anchorEl={anchor}
        open={!!anchor}
        onClose={() => setAnchor(null)}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}
        transformOrigin={{ vertical: 'top', horizontal: 'right' }}
        slotProps={{ paper: { sx: { mt: 1, minWidth: 264, borderRadius: '12px', border: 1, borderColor: 'divider',
          boxShadow: '0 8px 24px rgba(22, 38, 29, 0.14)', p: 1 } } }}
        MenuListProps={{ disablePadding: true }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '8px 8px 12px' }}>
          {avatar('mv-avatar mv-avatar--soft')}
          <div>
            <div style={{ fontWeight: 700 }}>{fullName || t('Account')}</div>
            <div className="mv-body-s" style={{ margin: 0 }}>{t(isStaff ? 'Staff' : isGuardian ? 'Guardian' : '')}</div>
          </div>
        </div>
        <Divider />
        {withLanguage && (
          <>
            <div style={{ padding: '12px 8px' }}>
              <div className="mv-body-s" style={{ fontWeight: 600, marginBottom: 8 }}>{t('Language')}</div>
              <LanguageToggle fullWidth />
            </div>
            <Divider />
          </>
        )}
        <ButtonBase
          onClick={() => logout()}
          sx={{ width: '100%', justifyContent: 'flex-start', gap: 1.5, minHeight: 44, mt: 1, px: 1, borderRadius: 1,
            color: 'error.main', fontWeight: 600, '&:hover': { backgroundColor: '#fdecea' } }}
        >
          <LogoutIcon fontSize="small" />
          {t('Logout')}
        </ButtonBase>
      </Menu>
    </>
  )
}

/**
 * Wide screens: the page header at the top of the main area, beside the sidebar: breadcrumbs on the left; language,
 * center (for staff at more than one) and account menu on the right.
 */
export function PageHeader() {
  const { home } = useNav()
  return (
    <header className="mv-topbar">
      <Breadcrumbs inline />
      <div className="mv-topbar__actions">
        <LanguageToggle />
        <CenterPicker home={home} tone="onLight" />
        <AccountMenu tone="onLight" withLanguage={false} />
      </div>
    </header>
  )
}

/**
 * Narrow screens (phones, the mobile app): the green bar with ☰, logo, school year, center and account menu; the
 * menu opens in a drawer from the left with the same search, sections, year and role as the wide sidebar.
 */
export default function Header() {
  const { t } = useTranslation()
  const { profile } = useSession()
  const { items, home } = useNav()
  const [drawerOpen, setDrawerOpen] = useState(false)
  const currentYear = useCurrentSchoolYear(!!profile).data

  return (
    <>
      <header className="mv-header">
        <div className="mv-header__container mv-appbar">
          <IconButton
            aria-label={t('Open menu')}
            aria-expanded={drawerOpen}
            aria-controls="mv-nav-drawer"
            onClick={() => setDrawerOpen(true)}
            sx={{ color: 'common.white', width: 44, height: 44 }}
          >
            <MenuIcon />
          </IconButton>

          <Link to={home} className="mv-header-logo">
            <img src={logo} alt="Malisiova" height={48} />
          </Link>

          {currentYear && (
            <span className="mv-appbar__year">
              <span className="mv-visually-hidden">{t('School Year')}: </span>
              {currentYear.title}
            </span>
          )}

          <CenterPicker home={home} />
          <AccountMenu tone="onBrand" withLanguage />
        </div>
      </header>
      <Breadcrumbs />

      <Drawer id="mv-nav-drawer" anchor="left" open={drawerOpen} onClose={() => setDrawerOpen(false)}
        slotProps={{ paper: { sx: { width: 288 } } }}>
        <div className="mv-drawer__head">
          <img src={logo} alt="Malisiova" height={44} className="mv-drawer__logo" />
          <IconButton aria-label={t('Close')} onClick={() => setDrawerOpen(false)} sx={{ color: 'common.white' }}>
            <CloseIcon />
          </IconButton>
        </div>
        <div className="mv-drawer__body">
          <SidebarSearch />
          <NavList items={items} onNavigate={() => setDrawerOpen(false)} />
          <SidebarFooter />
        </div>
      </Drawer>
    </>
  )
}
