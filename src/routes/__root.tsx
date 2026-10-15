import { createRootRouteWithContext, Link, Outlet } from '@tanstack/react-router'
import { useTranslation } from 'react-i18next'
import Header from '@/components/layout/Header'
import Breadcrumbs from '@/components/layout/Breadcrumbs'
import Footer from '@/components/layout/Footer'
import ActivityBar from '@/components/layout/ActivityBar'
import type { RouterContext } from '@/router'

export const Route = createRootRouteWithContext<RouterContext>()({
  component: RootLayout,
  notFoundComponent: NotFound,
})

function RootLayout() {
  return (
    <>
      <ActivityBar />
      <Header />
      <Breadcrumbs />
      <main className="mv-width-container">
        <Outlet />
      </main>
      <Footer />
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
