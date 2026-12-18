import { createFileRoute } from '@tanstack/react-router'
import MailScreen from '@/features/office/MailScreen'
import { tKey } from '@/lib/i18n'
import { RIGHTS } from '@/lib/rights'

export const Route = createFileRoute('/_staff/office/mail')({
  staticData: { rights: RIGHTS.mail, breadcrumb: tKey('Mail') },
  component: () => <MailScreen />,
})
