import { useEffect, useState, type MouseEvent } from 'react'
import { useTranslation } from 'react-i18next'
import dayjs from 'dayjs'
import Button from '@mui/material/Button'
import Dialog from '@mui/material/Dialog'
import DialogActions from '@mui/material/DialogActions'
import DialogContent from '@mui/material/DialogContent'
import DialogTitle from '@mui/material/DialogTitle'
import FormControlLabel from '@mui/material/FormControlLabel'
import IconButton from '@mui/material/IconButton'
import Switch from '@mui/material/Switch'
import ToggleButton from '@mui/material/ToggleButton'
import ToggleButtonGroup from '@mui/material/ToggleButtonGroup'
import ChevronLeftIcon from '@mui/icons-material/ChevronLeft'
import ChevronRightIcon from '@mui/icons-material/ChevronRight'
import { formatDate, isoDate } from '@/lib/format'
import { dayOfWeek, gridHours, placeDay, toMinutes, toTime } from '@/features/program/layout'
import { DAY_NAMES } from '@/features/program/texts'
import { byStart, isTimed, KIND_NAMES, monthGrid, viewRange, type AgendaEntry, type CalendarViewName } from './agenda'
import { useSession } from '@/lib/session'
import { holdsAny } from '@/lib/access'
import { RIGHTS } from '@/lib/rights'
import { useLessons } from './queries'
import { useOfficeAgenda } from './appointments'
import AppointmentDialog, { type AppointmentTarget } from './AppointmentDialog'

/** Pixels per minute of the day and week grids. */
const SCALE = 0.9
const SNAP = 30

/** The day the arrows move to. */
const step = (view: CalendarViewName, date: string, by: number) =>
  dayjs(date).add(by, view === 'day' ? 'day' : view === 'week' ? 'week' : 'month').format('YYYY-MM-DD')

const minutesNow = () => dayjs().hour() * 60 + dayjs().minute()

interface Props {
  view: CalendarViewName
  date: string
  onNavigate: (next: { view: CalendarViewName, date: string }) => void
  showLessons: boolean
  onShowLessons: (show: boolean) => void
  /** Opens the new appointment dialog (e.g. from ?new=true); onCreated is called when it closes. */
  creating?: boolean
  onCreated?: () => void
  /** Smaller, for the office home. */
  compact?: boolean
  /** Shown at the right of the toolbar. */
  actions?: React.ReactNode
}

/**
 * The office calendar (COM-CAL-001): Day / Week / Month of the office's appointments and councils and the center's
 * booked parent meetings; "Show lessons" draws the program's lessons gray, dashed and read-only so free time stands out. A red line marks the current time.
 */
export default function OfficeCalendar(props: Props) {
  const { view, date, onNavigate, showLessons, onShowLessons, creating, onCreated, compact, actions } = props
  const { t } = useTranslation()
  const { from, to } = viewRange(view, date)
  const { hasAuthority } = useSession()
  const canEdit = holdsAny(RIGHTS.calendarEdit, hasAuthority)
  const agenda = useOfficeAgenda(from, to)
  const lessons = useLessons(from, to, showLessons)
  const [opened, setOpened] = useState<AgendaEntry | null>(null)
  const [editing, setEditing] = useState<AppointmentTarget | null>(null)
  const target = editing ?? (creating && canEdit ? { date: view === 'day' ? date : undefined } : null)
  const closeDialog = () => {
    setEditing(null)
    if (creating) onCreated?.()
  }
  const [now, setNow] = useState(minutesNow)
  useEffect(() => {
    const timer = window.setInterval(() => setNow(minutesNow()), 60_000)
    return () => window.clearInterval(timer)
  }, [])

  const entries = [
    ...(agenda.data ?? []), ...(showLessons ? lessons.entries : []),
  ].filter(entry => entry.date >= from && entry.date <= to)
  const loading = agenda.isLoading || (showLessons && lessons.isLoading)
  const title = view === 'month'
    ? dayjs(date).format('MMMM YYYY')
    : view === 'day' ? `${t(DAY_NAMES[dayOfWeek(date)])} ${formatDate(date)}` : `${formatDate(from)} – ${formatDate(to)}`

  const open = (entry: AgendaEntry) => {
    if (!entry.readOnly && entry.appointmentId && canEdit) setEditing({ id: entry.appointmentId })
    else setOpened(entry)
  }

  return (
    <div className={compact ? 'mv-agenda mv-agenda--compact' : 'mv-agenda'}>
      <div className="mv-agenda__toolbar">
        <Button variant="outlined" size="small" onClick={() => onNavigate({ view, date: isoDate() })}>{t('Today')}</Button>
        <IconButton aria-label={t('Previous')} onClick={() => onNavigate({ view, date: step(view, date, -1) })}><ChevronLeftIcon /></IconButton>
        <IconButton aria-label={t('Next')} onClick={() => onNavigate({ view, date: step(view, date, 1) })}><ChevronRightIcon /></IconButton>
        <h2 className="mv-agenda__title" aria-live="polite">{title}</h2>
        <div className="mv-agenda__controls">
          {lessons.allowed && (
            <FormControlLabel
              control={<Switch checked={showLessons} onChange={event => onShowLessons(event.target.checked)} />}
              label={t('Show lessons')} labelPlacement="start"
            />
          )}
          <ToggleButtonGroup exclusive size="small" color="primary" value={view} aria-label={t('Calendar view')}
            onChange={(_, next: CalendarViewName | null) => next && onNavigate({ view: next, date })}
            sx={{ '& .MuiToggleButton-root': { minHeight: 40, px: 1.5, textTransform: 'none' } }}>
            <ToggleButton value="day">{t('Day')}</ToggleButton>
            <ToggleButton value="week">{t('Week')}</ToggleButton>
            <ToggleButton value="month">{t('Month')}</ToggleButton>
          </ToggleButtonGroup>
          {actions}
        </div>
      </div>
      <ul className="mv-agenda__legend" aria-label={t('Legend')}>
        {(['appointment', 'meeting', 'council', ...(showLessons ? ['lesson'] as const : [])] as const).map(kind => (
          <li key={kind}><i className={`mv-agenda__swatch mv-agenda__swatch--${kind}`} aria-hidden="true" />{t(KIND_NAMES[kind])}</li>
        ))}
      </ul>

      {loading && <p className="mv-body-s mv-agenda__note">{t('Loading…')}</p>}
      {agenda.isError && <p className="mv-body-s mv-agenda__note" role="alert">{t('The calendar could not be loaded')}</p>}
      {view === 'month'
        ? <MonthGrid date={date} entries={entries} onOpen={open} onDay={day => onNavigate({ view: 'day', date: day })} />
        : <TimeGrid days={view === 'day' ? [date] : weekOf(from, entries)} entries={entries} onOpen={open}
            onAddAt={canEdit ? (day, time) => setEditing({ date: day, startTime: time }) : undefined}
            dayStart={lessons.dayStart} dayEnd={lessons.dayEnd} now={now} compact={compact} />}

      <Dialog open={!!opened} onClose={() => setOpened(null)} fullWidth maxWidth="xs">
        {opened && (
          <>
            <DialogTitle>{opened.title}</DialogTitle>
            <DialogContent>
              <p className="mv-body-s" style={{ marginBottom: 4 }}>{t(opened.typeName ?? KIND_NAMES[opened.kind])}</p>
              <p className="mv-body">
                {t(DAY_NAMES[dayOfWeek(opened.date)])} {formatDate(opened.date)}
                {opened.startTime ? `, ${opened.startTime}–${opened.endTime}` : ` · ${t('All day')}`}
              </p>
              {opened.canceled && <p className="mv-status mv-status--danger">{t('canceled')}</p>}
              {opened.detail && <p className="mv-body-s">{opened.detail}</p>}
              {opened.kind === 'lesson' && <p className="mv-body-s">{t('Lessons are changed on the Program screen')}</p>}
            </DialogContent>
            <DialogActions><Button onClick={() => setOpened(null)}>{t('Close')}</Button></DialogActions>
          </>
        )}
      </Dialog>
      <AppointmentDialog target={target} onClose={closeDialog} />
    </div>
  )
}

/** Monday to Saturday; Sunday only when something happens on it. */
function weekOf(monday: string, entries: AgendaEntry[]) {
  const days = Array.from({ length: 7 }, (_, index) => dayjs(monday).add(index, 'day').format('YYYY-MM-DD'))
  return entries.some(entry => entry.date === days[6]) ? days : days.slice(0, 6)
}

const entryClass = (entry: AgendaEntry, base: string) => [
  base, `${base}--${entry.kind}`, entry.canceled ? `${base}--canceled` : '', entry.problem ? `${base}--problem` : '',
].filter(Boolean).join(' ')

const entryLabel = (entry: AgendaEntry, kind: string) =>
  [entry.startTime ? `${entry.startTime}–${entry.endTime}` : '', entry.title, entry.detail, kind].filter(Boolean).join(' · ')

const typeOf = (entry: AgendaEntry) => entry.typeName ?? KIND_NAMES[entry.kind]

function TimeGrid({ days, entries, onOpen, onAddAt, dayStart, dayEnd, now, compact }: {
  days: string[], entries: AgendaEntry[], onOpen: (entry: AgendaEntry) => void, onAddAt?: (date: string, time: string) => void
  dayStart?: string, dayEnd?: string, now: number, compact?: boolean
}) {
  const { t } = useTranslation()
  const timed = entries.filter(isTimed)
  const whole = entries.filter(entry => !isTimed(entry))
  const hours = gridHours(dayStart ?? '09:00', dayEnd ?? '21:00', timed.filter(entry => entry.endTime !== '23:59' && entry.startTime !== '00:00'))
  const scale = compact ? SCALE * 0.75 : SCALE
  const clamp = (minutes: number) => Math.min(hours.to, Math.max(hours.from, minutes))
  const top = (time: string) => (clamp(toMinutes(time)) - hours.from) * scale
  const height = (hours.to - hours.from) * scale
  const today = isoDate()
  const columns = `52px repeat(${days.length}, minmax(${compact ? 84 : 110}px, 1fr))`

  const addAt = (date: string, event: MouseEvent<HTMLDivElement>) => {
    if (!onAddAt || event.target !== event.currentTarget) return
    const minutes = hours.from + Math.floor(event.nativeEvent.offsetY / scale / SNAP) * SNAP
    onAddAt(date, toTime(Math.min(hours.to - SNAP, minutes)))
  }

  return (
    <div className="mv-calendar mv-agenda__grid" style={{ gridTemplateColumns: columns, ['--mv-hour' as string]: `${60 * scale}px` }}>
      <div className="mv-calendar__corner" />
      {days.map(date => (
        <div key={date} className={`mv-calendar__day-head${date === today ? ' mv-calendar__day-head--today' : ''}`}
          aria-current={date === today ? 'date' : undefined}>
          <span className="mv-agenda__weekday">{t(DAY_NAMES[dayOfWeek(date)]).slice(0, 3)}</span>
          <b className="mv-agenda__daynum">{dayjs(date).date()}</b>
        </div>
      ))}
      {whole.length > 0 && (
        <>
          <div className="mv-agenda__allday-label">{t('All day')}</div>
          {days.map(date => (
            <div key={date} className="mv-agenda__allday">
              {whole.filter(entry => entry.date === date).map(entry => (
                <button key={entry.id + date} type="button" className={entryClass(entry, 'mv-agenda__chip')}
                  aria-label={entryLabel(entry, t(typeOf(entry)))} onClick={() => onOpen(entry)}>{entry.title}</button>
              ))}
            </div>
          ))}
        </>
      )}
      <div className="mv-calendar__hours" style={{ height }}>
        {Array.from({ length: (hours.to - hours.from) / 60 }, (_, index) => (
          <span key={index} style={{ top: index * 60 * scale }}>{toTime(hours.from + index * 60)}</span>
        ))}
      </div>
      {days.map(date => (
        <div key={date} className={`mv-calendar__day mv-agenda__day${onAddAt ? ' mv-calendar__day--editable' : ''}${date === today ? ' mv-agenda__day--today' : ''}`}
          style={{ height }} onClick={event => addAt(date, event)}
          title={onAddAt ? t('Click an empty time to add an appointment') : undefined}>
          {placeDay(timed.filter(entry => entry.date === date)).map(({ item, lane, lanes }) => {
            const tall = Math.max(18, (clamp(toMinutes(item.endTime)) - clamp(toMinutes(item.startTime))) * scale - 2)
            return (
            <button key={item.id + date} type="button" onClick={() => onOpen(item)}
              aria-label={entryLabel(item, t(typeOf(item)))} title={entryLabel(item, t(typeOf(item)))}
              className={`${entryClass(item, 'mv-agenda__item')}${tall < 34 ? ' mv-agenda__item--short' : ''}`}
              style={{
                top: top(item.startTime), height: tall,
                left: `calc(${(lane / lanes) * 100}% + 2px)`, width: `calc(${100 / lanes}% - 4px)`,
              }}>
              <span className="mv-agenda__time">{item.startTime}</span>
              <span className="mv-agenda__name">{item.title}{item.problem ? ' ⚠' : ''}</span>
            </button>
            )
          })}
          {date === today && now >= hours.from && now <= hours.to && (
            <div className="mv-agenda__now" style={{ top: (now - hours.from) * scale }} aria-label={t('Now')} role="img" />
          )}
        </div>
      ))}
    </div>
  )
}

function MonthGrid({ date, entries, onOpen, onDay }: {
  date: string, entries: AgendaEntry[], onOpen: (entry: AgendaEntry) => void, onDay: (date: string) => void
}) {
  const { t } = useTranslation()
  const month = dayjs(date).month()
  const today = isoDate()
  const days = monthGrid(date)
  return (
    <div className="mv-agenda__month" role="grid" aria-label={dayjs(date).format('MMMM YYYY')}>
      {days.slice(0, 7).map(day => <div key={day} className="mv-agenda__month-head" role="columnheader">{t(DAY_NAMES[dayOfWeek(day)]).slice(0, 3)}</div>)}
      {days.map(day => {
        const own = entries.filter(entry => entry.date === day).sort(byStart)
        return (
          <div key={day} role="gridcell"
            className={`mv-agenda__cell${dayjs(day).month() !== month ? ' mv-agenda__cell--other' : ''}${day === today ? ' mv-agenda__cell--today' : ''}`}>
            <button type="button" className="mv-agenda__cell-day" onClick={() => onDay(day)}
              aria-label={`${t(DAY_NAMES[dayOfWeek(day)])} ${formatDate(day)}`}>{dayjs(day).date()}</button>
            {own.slice(0, 3).map(entry => (
              <button key={entry.id + day} type="button" className={entryClass(entry, 'mv-agenda__chip')} onClick={() => onOpen(entry)}
                aria-label={entryLabel(entry, t(typeOf(entry)))}>
                {entry.startTime && <b>{entry.startTime}</b>} {entry.title}
              </button>
            ))}
            {own.length > 3 && (
              <button type="button" className="mv-agenda__more" onClick={() => onDay(day)}>{t('+{count} more', { count: own.length - 3 })}</button>
            )}
          </div>
        )
      })}
    </div>
  )
}
