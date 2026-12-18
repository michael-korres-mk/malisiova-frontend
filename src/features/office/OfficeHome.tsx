import { useState } from 'react'
import { Link } from '@tanstack/react-router'
import { useQuery } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import dayjs from 'dayjs'
import Button from '@mui/material/Button'
import IconButton from '@mui/material/IconButton'
import AddIcon from '@mui/icons-material/Add'
import CampaignOutlined from '@mui/icons-material/CampaignOutlined'
import MailOutlined from '@mui/icons-material/MailOutlined'
import EventOutlined from '@mui/icons-material/EventOutlined'
import FactCheckOutlined from '@mui/icons-material/FactCheckOutlined'
import CalendarMonthOutlined from '@mui/icons-material/CalendarMonthOutlined'
import ChevronLeftIcon from '@mui/icons-material/ChevronLeft'
import ChevronRightIcon from '@mui/icons-material/ChevronRight'
import OpenInNewIcon from '@mui/icons-material/OpenInNew'
import PersonIcon from '@mui/icons-material/Person'
import api, { type Page } from '@/lib/api'
import { formatDate, formatLongDate, isoDate } from '@/lib/format'
import { useSession } from '@/lib/session'
import { holdsAny } from '@/lib/access'
import { RIGHTS } from '@/lib/rights'
import { toMinutes } from '@/features/program/layout'
import NoteDialog from './NoteDialog'
import OfficeCalendar from './OfficeCalendar'
import type { CalendarViewName } from './agenda'
import { DoneBox, PriorityPill } from './NoteParts'
import { useDueText, useNoteCounts, useNotes, type OfficeNote } from './notes'
import { useLessons } from './queries'
import { useWebmail, usableWebmailUrl } from './webmail'
import { byStart } from './agenda'

/** The roles the user acts in at the active center, for the summary card. */
function useRoleTitle() {
  const { t } = useTranslation()
  const { me, profile } = useSession()
  const atCenter = me?.centers.find(entry => entry.center.id === me.activeCenter?.id)?.roles
  return (atCenter ?? profile?.roles ?? []).map(role => role.title).filter(Boolean).join(', ') || t('Staff')
}

const greeting = (hour: number) => (hour < 12 ? 'Good morning' : hour < 18 ? 'Good afternoon' : 'Good evening')

/**
 * Home of the office (secretary layout, mockup v2): the user's own widgets on the left (summary, SOS & tasks, quick
 * actions), the school's day on the right (lessons today, calendar, mail, announcements). Each part needs its right.
 */
export default function OfficeHome() {
  const { t } = useTranslation()
  const { hasAuthority } = useSession()
  const can = (rights: readonly string[]) => holdsAny(rights, hasAuthority)
  const [addingNote, setAddingNote] = useState(false)

  return (
    <section className="mv-page mv-office">
      <header className="mv-office__head">
        <h1 className="mv-heading-l">{t(greeting(dayjs().hour()))}</h1>
        <span className="mv-body-s">{formatLongDate(isoDate())}</span>
      </header>
      <div className="mv-office__grid">
        <div className="mv-office__side">
          <SummaryCard />
          {can(RIGHTS.notes) && <NotesTimeline onAdd={can(RIGHTS.notesEdit) ? () => setAddingNote(true) : undefined} />}
          <QuickActions onAddNote={() => setAddingNote(true)} />
        </div>
        <div className="mv-office__main">
          {can(RIGHTS.program) && <LessonsToday />}
          {can(RIGHTS.calendar) && <CalendarCard />}
          <div className="mv-office__pair">
            {can(RIGHTS.mail) && <MailCard />}
            {can(RIGHTS.announcements) && <AnnouncementsCard />}
          </div>
        </div>
      </div>
      <NoteDialog open={addingNote} onClose={() => setAddingNote(false)} />
    </section>
  )
}

function SummaryCard() {
  const { t } = useTranslation()
  const { profile, activeCenter, hasAuthority } = useSession()
  const counts = useNoteCounts()
  const today = isoDate()
  const lessons = useLessons(today, today, holdsAny(RIGHTS.program, hasAuthority))
  const role = useRoleTitle()
  const initials = [profile?.firstName, profile?.lastName].map(name => name?.trim().charAt(0) ?? '').join('').toUpperCase()
  const name = [profile?.firstName, profile?.lastName].filter(Boolean).join(' ')
  const figures = [
    ...(holdsAny(RIGHTS.notes, hasAuthority) ? [
      { value: counts.loaded ? counts.sos : '–', label: t('SOS notes'), tone: 'sos' },
      { value: counts.loaded ? counts.tasks : '–', label: t('Open tasks'), tone: 'task' },
    ] : []),
    ...(lessons.allowed ? [{ value: lessons.data ? lessons.entries.filter(entry => !entry.canceled).length : '–', label: t('Lessons today'), tone: 'lesson' }] : []),
  ]
  return (
    <div className="mv-office-card mv-summary" aria-label={t('Summary')} role="region">
      <div className="mv-summary__who">
        <span className="mv-summary__avatar" aria-hidden="true">{initials || <PersonIcon />}</span>
        <div>
          <div className="mv-summary__name">{name || role}</div>
          <div className="mv-summary__role">{role}{activeCenter?.title ? ` · ${activeCenter.title}` : ''}</div>
        </div>
      </div>
      {figures.length > 0 && (
        <dl className="mv-summary__figures">
          {figures.map(figure => (
            <div key={figure.label} className={`mv-summary__figure mv-summary__figure--${figure.tone}`}>
              <dd>{figure.value}</dd>
              <dt>{figure.label}</dt>
            </div>
          ))}
        </dl>
      )}
    </div>
  )
}

function NotesTimeline({ onAdd }: { onAdd?: () => void }) {
  const { t } = useTranslation()
  const notes = useNotes(false)
  const due = useDueText()
  const [editing, setEditing] = useState<OfficeNote | null>(null)
  const shown = (notes.data ?? []).slice(0, 6)
  return (
    <div className="mv-office-card" role="region" aria-labelledby="mv-notes-title">
      <div className="mv-office-card__head">
        <h2 id="mv-notes-title" className="mv-office-card__title">{t('SOS & tasks')}</h2>
        {onAdd && <Button variant="contained" size="small" startIcon={<AddIcon />} onClick={onAdd}>{t('Add note')}</Button>}
      </div>
      {notes.isLoading && <p className="mv-body-s">{t('Loading…')}</p>}
      {notes.isError && <p className="mv-body-s">{t('The notes could not be loaded')}</p>}
      {notes.data && shown.length === 0 && <p className="mv-body-s">{t('No open notes.')}</p>}
      <ol className="mv-timeline">
        {shown.map(note => (
          <li key={note.id} className={`mv-timeline__item mv-timeline__item--${note.done ? 'done' : note.priority === 'SOS' ? 'sos' : 'task'}`}>
            <div className="mv-timeline__card">
              <button type="button" className="mv-timeline__title" onClick={() => onAdd && setEditing(note)} disabled={!onAdd}>
                {note.title}
              </button>
              <div className="mv-timeline__meta">
                <PriorityPill note={note} />
                <span>{[due(note), dayjs(note.createdAt).format(dayjs(note.createdAt).isSame(dayjs(), 'day') ? 'HH:mm' : 'DD/MM')].filter(Boolean).join(' · ')}</span>
              </div>
            </div>
            <DoneBox note={note} />
          </li>
        ))}
      </ol>
      <Link to="/office/notes" className="mv-office-card__link">{t('All notes')} ›</Link>
      <NoteDialog open={!!editing} note={editing} onClose={() => setEditing(null)} />
    </div>
  )
}

function QuickActions({ onAddNote }: { onAddNote: () => void }) {
  const { t } = useTranslation()
  const { hasAuthority } = useSession()
  const can = (rights: readonly string[]) => holdsAny(rights, hasAuthority)
  const actions = [
    can(RIGHTS.notesEdit) && <button key="note" type="button" className="mv-quick" onClick={onAddNote}><AddIcon />{t('Add note')}</button>,
    can(RIGHTS.announcementsEdit) && (
      <Link key="announcement" className="mv-quick" to="/admin/announcements-edit/{-$id}" search={{ mode: 'new' }}><CampaignOutlined />{t('New announcement')}</Link>
    ),
    can(RIGHTS.mail) && <Link key="mail" className="mv-quick" to="/office/mail"><MailOutlined />{t('Compose mail')}</Link>,
    can(RIGHTS.calendarEdit) && <Link key="event" className="mv-quick" to="/office/calendar" search={{ new: true }}><EventOutlined />{t('New event')}</Link>,
    can(RIGHTS.attendance) && <Link key="attendance" className="mv-quick" to="/staff/attendance"><FactCheckOutlined />{t('Attendance')}</Link>,
    can(RIGHTS.program) && <Link key="program" className="mv-quick" to="/admin/program"><CalendarMonthOutlined />{t('Program')}</Link>,
  ].filter(Boolean)
  if (!actions.length) return null
  return (
    <div className="mv-office-card" role="region" aria-labelledby="mv-quick-title">
      <h2 id="mv-quick-title" className="mv-office-card__title">{t('Quick actions')}</h2>
      <div className="mv-quick-grid">{actions}</div>
    </div>
  )
}

function LessonsToday() {
  const { t } = useTranslation()
  const [day, setDay] = useState(isoDate())
  const lessons = useLessons(day, day)
  const isToday = day === isoDate()
  const now = dayjs().hour() * 60 + dayjs().minute()
  const entries = [...lessons.entries].sort(byStart)
  return (
    <div className="mv-office-card" role="region" aria-labelledby="mv-lessons-title">
      <div className="mv-office-card__head">
        <h2 id="mv-lessons-title" className="mv-office-card__title">{t(isToday ? 'Lessons today' : 'Lessons')}</h2>
        <span className="mv-daypick">
          <IconButton size="small" aria-label={t('Previous day')} onClick={() => setDay(dayjs(day).subtract(1, 'day').format('YYYY-MM-DD'))}><ChevronLeftIcon fontSize="small" /></IconButton>
          <span>{dayjs(day).format('ddd DD/MM')}</span>
          <IconButton size="small" aria-label={t('Next day')} onClick={() => setDay(dayjs(day).add(1, 'day').format('YYYY-MM-DD'))}><ChevronRightIcon fontSize="small" /></IconButton>
        </span>
        <Link to="/admin/program" search={{ week: day }} className="mv-office-card__link mv-office-card__link--head">{t('Open Program')} ›</Link>
      </div>
      {lessons.isLoading && <p className="mv-body-s">{t('Loading…')}</p>}
      {lessons.isError && <p className="mv-body-s">{t('The program could not be loaded')}</p>}
      {lessons.data && entries.length === 0 && <p className="mv-body-s">{t('No lessons on this day')}</p>}
      <ul className="mv-lessons">
        {entries.map(entry => {
          const current = isToday && now >= toMinutes(entry.startTime!) && now < toMinutes(entry.endTime!)
          return (
            <li key={entry.id} className={['mv-lesson', current ? 'mv-lesson--now' : '', entry.problem ? 'mv-lesson--problem' : '', entry.canceled ? 'mv-lesson--canceled' : ''].join(' ')}>
              <span className="mv-lesson__time">
                {entry.startTime} – {entry.endTime}
                {current && ` · ${t('now')}`}
                {entry.problem && ` · ${t('needs attention')}`}
                {entry.canceled && ` · ${t('canceled')}`}
              </span>
              <span className="mv-lesson__title">{entry.title}</span>
              {entry.detail && <span className="mv-lesson__detail">{entry.detail}</span>}
            </li>
          )
        })}
      </ul>
    </div>
  )
}

function CalendarCard() {
  const { t } = useTranslation()
  const [view, setView] = useState<CalendarViewName>('week')
  const [date, setDate] = useState(isoDate())
  const [lessons, setLessons] = useState(true)
  return (
    <div className="mv-office-card mv-office-card--flush" role="region" aria-label={t('Calendar')}>
      <OfficeCalendar compact view={view} date={date} showLessons={lessons} onShowLessons={setLessons}
        onNavigate={next => { setView(next.view); setDate(next.date) }}
        actions={<Link to="/office/calendar" search={{ view: view === 'week' ? undefined : view, date: date === isoDate() ? undefined : date, lessons: lessons || undefined }}
          className="mv-office-card__link">{t('Open Calendar')} ›</Link>} />
    </div>
  )
}

function MailCard() {
  const { t } = useTranslation()
  const webmail = useWebmail()
  const url = usableWebmailUrl(webmail.data?.webmailUrl)
  return (
    <div className="mv-office-card" role="region" aria-labelledby="mv-mail-title">
      <div className="mv-office-card__head">
        <h2 id="mv-mail-title" className="mv-office-card__title">{t('Mail')}</h2>
      </div>
      <p className="mv-body-s">{url ? t('The office mailbox of the center.') : t('No webmail address is set for this center yet.')}</p>
      <div className="mv-button-group" style={{ margin: 0 }}>
        <Button component={Link} to="/office/mail" variant="contained" startIcon={<MailOutlined />}>{t('Open Mail')}</Button>
        {url && <Button href={url} target="_blank" rel="noopener noreferrer" startIcon={<OpenInNewIcon />}>{t('Open in new tab')}</Button>}
      </div>
    </div>
  )
}

interface AnnouncementRow { id: number, title: string, publishDate?: string | null, enabled: boolean }

function AnnouncementsCard() {
  const { t } = useTranslation()
  const { profile } = useSession()
  const latest = useQuery({
    queryKey: ['announcements', 'latest', profile?.school?.id],
    queryFn: async () => (await api.get<Page<AnnouncementRow>>('announcements/search', {
      params: { school: profile?.school?.id, page: 0, size: 3, sort: 'publishDate,desc' },
    })).data.content,
  })
  return (
    <div className="mv-office-card" role="region" aria-labelledby="mv-ann-title">
      <div className="mv-office-card__head">
        <h2 id="mv-ann-title" className="mv-office-card__title">{t('Announcements')}</h2>
        <Link to="/admin/announcements-list" className="mv-office-card__link mv-office-card__link--head">{t('All')} ›</Link>
      </div>
      {latest.isLoading && <p className="mv-body-s">{t('Loading…')}</p>}
      {latest.data && latest.data.length === 0 && <p className="mv-body-s">{t('No announcements yet.')}</p>}
      <ul className="mv-rows">
        {latest.data?.map(row => (
          <li key={row.id}>
            <Link to="/admin/announcements-edit/{-$id}" params={{ id: String(row.id) }} search={{ mode: 'view' }} className="mv-rows__title">{row.title}</Link>
            <span className="mv-rows__meta">{formatDate(row.publishDate)}</span>
            {!row.enabled && <span className="mv-note-pill mv-note-pill--task">{t('Draft')}</span>}
          </li>
        ))}
      </ul>
    </div>
  )
}
