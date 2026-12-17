import { useEffect } from 'react'
import { Link } from '@tanstack/react-router'
import { useQuery } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import type { SvgIconComponent } from '@mui/icons-material'
import api, { type Page } from '@/lib/api'
import type { StaticRoutePath } from '@/lib/links'
import { GUARDIAN_NAV, ORGANIZATION_NAV, STAFF_NAV, allowedNav, type NavItem } from '@/lib/navigation'
import { useSession } from '@/lib/session'

interface Card {
  to: StaticRoutePath
  title: string
  icon: SvgIconComponent
  notification?: string | null
}

export function CardGrid({ cards }: { cards: Card[] }) {
  const { t } = useTranslation()
  return (
    <div className="mv-dashboard">
      {cards.map(card => {
        const Icon = card.icon
        return (
          <div key={card.to} className="button-card">
            <Link to={card.to}>
              <span className="button-card-count"><Icon /></span>
              <span className="card-content-font-size">{t(card.title)}</span>
            </Link>
            {card.notification && <div className="button-card-content-footer">{card.notification}</div>}
          </div>
        )
      })}
    </div>
  )
}

/** The navigation sections other than home (and child switching), as cards: the menu's entries, so the same rights apply. */
const sections = (items: NavItem[]) => items.filter(item => !item.exact && item.to !== '/student-select')

export function StaffDashboard() {
  const { hasAuthority } = useSession()
  return <CardGrid cards={sections(allowedNav(STAFF_NAV, hasAuthority)).map(({ to, title, icon }) => ({ to, title, icon }))} />
}

/** Administration of the center's structure: one card per screen the user may open. */
export function OrganizationDashboard() {
  const { t } = useTranslation()
  const { hasAuthority } = useSession()
  return (
    <section className="mv-page">
      <header className="mv-page__header">
        <h1 className="mv-heading-xl">{t('Organization')}</h1>
        <p className="mv-body-s">{t('Organization help')}</p>
      </header>
      <CardGrid cards={allowedNav(ORGANIZATION_NAV, hasAuthority).map(({ to, title, icon }) => ({ to, title, icon }))} />
    </section>
  )
}

/** Parent home: one card per area the parent's rights allow (SEC-NAV-001), with a note when there are new grades or unread announcements. */
export function GuardianDashboard() {
  const { t } = useTranslation()
  const { student, hasAuthority } = useSession()
  const badges = useQuery({
    queryKey: ['guardian-badges', student?.id],
    queryFn: async () => {
      const [announcements, grades] = await Promise.all([
        api.get<Page<{ acknowledgement: boolean }>>('announcements/search', { params: { student: student!.id } }),
        api.get<number>('assessments/new', { params: { student: student!.id } }),
      ])
      return {
        unreadAnnouncements: announcements.data.content.filter(item => !item.acknowledgement).length,
        newGrades: grades.data,
      }
    },
    enabled: !!student?.id,
    // Badges are a convenience; the dashboard works without them.
    retry: false,
  })
  const { refetch } = badges

  // A push notification may announce new items while the page is open.
  useEffect(() => {
    const onNotification = () => refetch()
    window.addEventListener('notification-received', onNotification)
    return () => window.removeEventListener('notification-received', onNotification)
  }, [refetch])

  const notes: Partial<Record<StaticRoutePath, string | null>> = {
    '/guardian/grades': badges.data?.newGrades ? t('New Grade Notification') : null,
    '/guardian/announcements-list': badges.data?.unreadAnnouncements ? t('New Announcement Notification') : null,
  }
  return <CardGrid cards={sections(allowedNav(GUARDIAN_NAV, hasAuthority)).map(({ to, title, icon }) => ({ to, title, icon, notification: notes[to] }))} />
}
