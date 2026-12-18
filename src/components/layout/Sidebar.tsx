import { useEffect, useId, useRef, useState } from 'react'
import { Link, useRouterState } from '@tanstack/react-router'
import { useTranslation } from 'react-i18next'
import SearchIcon from '@mui/icons-material/Search'
import logo from '@/assets/images/malisiova-logo.png' // white on transparent: drawn on a brand-green tile
import { groupNav, isNavActive, type NavItem } from '@/lib/navigation'
import { useSession } from '@/lib/session'
import { useCurrentSchoolYear } from '@/features/organization/queries'
import { useNoteCounts } from '@/features/office/notes'
import { useNav } from './layout'

/** The menu entries in their sections (School, Office); a section without entries is left out. */
export function NavList({ items, onNavigate }: { items: NavItem[], onNavigate?: () => void }) {
  const { t } = useTranslation()
  const pathname = useRouterState({ select: state => state.location.pathname })
  return (
    <nav className="mv-sidenav" aria-label={t('Main menu')}>
      {groupNav(items).map(section => {
        const labelId = section.group && `mv-sidenav-${section.group.id}`
        return (
          <div key={section.group?.id ?? section.items[0].to} className="mv-sidenav__section"
            role={section.group ? 'group' : undefined} aria-labelledby={labelId}>
            {section.group && <div id={labelId} className="mv-sidenav__label">{t(section.group.title)}</div>}
            {section.items.map(item => {
              const active = isNavActive(item, pathname)
              const Icon = item.icon
              return (
                <Link
                  key={item.to}
                  to={item.to}
                  className={active ? 'mv-sidenav__link is-active' : 'mv-sidenav__link'}
                  aria-current={active ? 'page' : undefined}
                  onClick={onNavigate}
                >
                  <Icon fontSize="small" />
                  <span>{t(item.title)}</span>
                  {item.counter === 'sos' && <SosCounter />}
                </Link>
              )
            })}
          </div>
        )
      })}
    </nav>
  )
}

/** Open SOS notes beside the Notes entry (red); nothing while there are none. */
function SosCounter() {
  const { t } = useTranslation()
  const { sos } = useNoteCounts()
  if (!sos) return null
  return <span className="mv-sidenav__count mv-sidenav__count--danger" aria-label={t('{count} open SOS notes', { count: sos })}>{sos}</span>
}

/**
 * Full-text search box. UI only for now (no search API yet): typing shows that search is coming. With `shortcut`,
 * Ctrl K (⌘ K) focuses it from anywhere on the page.
 */
export function SidebarSearch({ shortcut = false }: { shortcut?: boolean }) {
  const { t } = useTranslation()
  const [query, setQuery] = useState('')
  const input = useRef<HTMLInputElement>(null)
  const noteId = useId()

  useEffect(() => {
    if (!shortcut) return
    const onKey = (event: KeyboardEvent) => {
      if ((event.ctrlKey || event.metaKey) && !event.altKey && event.key.toLowerCase() === 'k') {
        event.preventDefault()
        input.current?.focus()
        input.current?.select()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [shortcut])

  return (
    <form role="search" className="mv-search" onSubmit={event => event.preventDefault()}>
      <label className="mv-search__box">
        <SearchIcon fontSize="small" aria-hidden="true" />
        <input
          ref={input}
          type="search"
          value={query}
          onChange={event => setQuery(event.target.value)}
          placeholder={t('Search everything…')}
          aria-label={t('Search everything')}
          aria-describedby={noteId}
          aria-keyshortcuts={shortcut ? 'Control+K' : undefined}
          autoComplete="off"
        />
        {shortcut && <kbd aria-hidden="true">Ctrl K</kbd>}
      </label>
      <div id={noteId} className="mv-search__note" aria-live="polite">
        {query.trim() ? t('Search is coming soon') : null}
      </div>
    </form>
  )
}

/** The roles the user acts in now: those at the active center (staff), else the roles of their account. */
function useActiveRole() {
  const { t } = useTranslation()
  const { me, profile, isStaff, isGuardian } = useSession()
  const atCenter = me?.centers.find(entry => entry.center.id === me.activeCenter?.id)?.roles
  const titles = (atCenter ?? profile?.roles ?? []).map(role => role.title).filter(Boolean)
  return titles.length ? titles.join(', ') : t(isStaff ? 'Staff' : isGuardian ? 'Guardian' : '')
}

/** School year and active role, at the bottom of the sidebar and the drawer. */
export function SidebarFooter() {
  const { t } = useTranslation()
  const { profile } = useSession()
  const currentYear = useCurrentSchoolYear(!!profile).data
  const role = useActiveRole()
  return (
    <div className="mv-sidebar__foot">
      {currentYear && <div>{t('School Year')}: <b>{currentYear.title}</b></div>}
      {role && <div>{t('Signed in as')}: <b>{role}</b></div>}
    </div>
  )
}

/** Fixed left sidebar on wide screens: logo, search, the menu in sections, school year and role. */
export default function Sidebar() {
  const { items, home } = useNav()
  return (
    <aside className="mv-sidebar">
      <Link to={home} className="mv-sidebar__brand">
        <img src={logo} alt="Malisiova" height={40} />
      </Link>
      <SidebarSearch shortcut />
      <NavList items={items} />
      <SidebarFooter />
    </aside>
  )
}
