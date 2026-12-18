import { ErrorComponent, Link, type ErrorComponentProps } from '@tanstack/react-router'
import { useTranslation } from 'react-i18next'
import BlockOutlined from '@mui/icons-material/BlockOutlined'
import { NotAllowedError } from '@/lib/access'
import { useNav } from './layout'

/** In place of a page the user holds no right for (SEC-NAV-001): the address stays; Home is one click away. */
export default function NotAllowed() {
  const { t } = useTranslation()
  const { home } = useNav()
  return (
    <section className="mv-page mv-not-allowed" aria-labelledby="mv-not-allowed-title">
      <BlockOutlined className="mv-not-allowed__icon" aria-hidden="true" />
      <h1 id="mv-not-allowed-title" className="mv-heading-l">{t('Not allowed')}</h1>
      <p className="mv-body">{t('Not allowed help')}</p>
      <Link to={home} className="mv-link">{t('Back to home')}</Link>
    </section>
  )
}

/** Error boundary of the staff and parent areas: "not allowed" for a missing right, the router's default otherwise. */
export function AreaError(props: ErrorComponentProps) {
  return props.error instanceof NotAllowedError ? <NotAllowed /> : <ErrorComponent {...props} />
}
