import { createRootRouteWithContext, Link, Outlet } from '@tanstack/react-router'
import { useTranslation } from 'react-i18next'
import Header, { PageHeader } from '@/components/layout/Header'
import Sidebar from '@/components/layout/Sidebar'
import { useWideLayout } from '@/components/layout/layout'
import Footer from '@/components/layout/Footer'
import ActivityBar from '@/components/layout/ActivityBar'
import type { RouterContext } from '@/router'

export const Route = createRootRouteWithContext<RouterContext>()({
  component: RootLayout,
  notFoundComponent: NotFound,
})

/**
 * Wide screens: a fixed sidebar (logo, search, menu, year and role) beside the main area, which starts with the page
 * header (breadcrumbs; language, center, account). Narrow screens: the green bar with its drawer above the page.
 */
function RootLayout() {
  const wide = useWideLayout()
  return (
    <>
      <ActivityBar />
      <div className={wide ? 'mv-shell mv-shell--wide' : 'mv-shell'}>
        {wide && <Sidebar />}
        <div className="mv-shell__main">
          {wide ? <PageHeader /> : <Header />}
          <main className="mv-width-container">
            <Outlet />
          </main>
          <Footer />
        </div>
      </div>
    </>
  )
}

function NotFound() {
  const { t } = useTranslation()
  return (
    <section className="mv-page">
      <h1 className="mv-heading-l">404</h1>
      <p className="mv-body">{t('Something went wrong, please try again')}</p>
      <Link to="/" className="mv-link">{t('Home')}</Link>
    </section>
  )
}
