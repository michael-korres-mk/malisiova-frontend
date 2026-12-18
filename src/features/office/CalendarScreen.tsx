import { useNavigate, useSearch } from '@tanstack/react-router'
import { useTranslation } from 'react-i18next'
import Button from '@mui/material/Button'
import AddIcon from '@mui/icons-material/Add'
import { isoDate } from '@/lib/format'
import { useSession } from '@/lib/session'
import { holdsAny } from '@/lib/access'
import { RIGHTS } from '@/lib/rights'
import OfficeCalendar from './OfficeCalendar'

/** The Calendar screen (COM-CAL-001): opens in Week view on today; the view, day and lessons toggle stay in the URL. */
export default function CalendarScreen() {
  const { t } = useTranslation()
  const search = useSearch({ from: '/_staff/office/calendar' })
  const navigate = useNavigate({ from: '/office/calendar' })
  const view = search.view ?? 'week'
  const date = search.date ?? isoDate()
  const { hasAuthority } = useSession()
  const canEdit = holdsAny(RIGHTS.calendarEdit, hasAuthority)
  return (
    <section className="mv-page">
      <header className="mv-page__header">
        <h1 className="mv-heading-l">{t('Calendar')}</h1>
        <p className="mv-body-s">{t('Calendar help')}</p>
      </header>
      <OfficeCalendar
        view={view} date={date}
        onNavigate={next => navigate({ search: prev => ({ ...prev, view: next.view === 'week' ? undefined : next.view, date: next.date === isoDate() ? undefined : next.date }) })}
        showLessons={!!search.lessons}
        onShowLessons={show => navigate({ search: prev => ({ ...prev, lessons: show || undefined }) })}
        creating={!!search.new}
        onCreated={() => navigate({ search: prev => ({ ...prev, new: undefined }) })}
        actions={canEdit && (
          <Button variant="contained" startIcon={<AddIcon />} onClick={() => navigate({ search: prev => ({ ...prev, new: true }) })}>
            {t('New appointment')}
          </Button>
        )}
      />
    </section>
  )
}
