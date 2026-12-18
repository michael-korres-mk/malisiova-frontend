import { useRef, useState, type DragEvent, type MouseEvent } from 'react'
import { useNavigate, useSearch } from '@tanstack/react-router'
import { useTranslation } from 'react-i18next'
import dayjs from 'dayjs'
import Button from '@mui/material/Button'
import Dialog from '@mui/material/Dialog'
import DialogActions from '@mui/material/DialogActions'
import DialogContent from '@mui/material/DialogContent'
import DialogTitle from '@mui/material/DialogTitle'
import IconButton from '@mui/material/IconButton'
import MenuItem from '@mui/material/MenuItem'
import TextField from '@mui/material/TextField'
import ChevronLeftIcon from '@mui/icons-material/ChevronLeft'
import ChevronRightIcon from '@mui/icons-material/ChevronRight'
import WarningAmberIcon from '@mui/icons-material/WarningAmber'
import ErrorOutlineIcon from '@mui/icons-material/ErrorOutline'
import { formatDate, isoDate } from '@/lib/format'
import { useSession } from '@/lib/session'
import { useGroups } from '@/features/organization/queries'
import { groupOptions } from '@/features/organization/groupOptions'
import { usePeopleOptions } from '@/features/organization/forms'
import { programSearchSchema } from './search'
import { dayOfWeek, gridHours, hourStartAt, hoursOn, mondayOf, nearestHourStart, placeDay, toMinutes, toTime, weekDays, type NumberedHour } from './layout'
import { hourLabel, ordinal } from './hours'
import { useCalendar, usePublication, useRooms, type CalendarItem, type Perspective } from './queries'
import SlotDialog, { type SlotTarget } from './SlotDialog'
import PublishDialog from './PublishDialog'
import LessonChangeDialog, { type Drop } from './LessonChangeDialog'
import NewLessonDialog, { type NewLessonTarget } from './NewLessonDialog'
import LessonStudentsDialog from './LessonStudentsDialog'
import { CONFLICT_NAMES, DAY_NAMES } from './texts'

/** Pixels per minute of the grid. */
const SCALE = 1.1
/** New lessons start on a quarter of an hour. */
const SNAP = 15

const COLORS = 8
const colorOf = (key: string) => [...key].reduce((sum, char) => (sum * 31 + char.charCodeAt(0)) % 1009, 7) % COLORS

/**
 * The center's program as a week calendar (SCH-TT-001, SCH-CHK-001, SCH-PUB-001). While it is a draft, staff with
 * program_edit add a lesson by clicking an empty time, open one to change or remove it, see each lesson's conflicts
 * as they arise and publish it; once published it is shown as it stands, dated lessons and all. Teachers and
 * guardians see their own published program. Staff with program_changes_edit change a published lesson by dragging it
 * to another time or opening it (SCH-CHG-001); every change is previewed before it is applied.
 */
export default function ProgramCalendar({ area = 'admin' }: { area?: 'admin' | 'guardian' }) {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const { hasAuthority, student } = useSession()
  const staff = hasAuthority('program_view')
  const canEdit = hasAuthority('program_edit')
  const canChange = hasAuthority('program_changes_edit')
  /** A teacher proposes changes to their own lessons (SCH-RES-001, plan D17). */
  const canPropose = !staff && area === 'admin' && hasAuthority('program_change_proposals_edit')
  const search = programSearchSchema.parse(useSearch({ strict: false }))
  const monday = mondayOf(search.week ?? isoDate())
  const perspective: Perspective = area === 'guardian' ? 'STUDENT' : staff ? (search.perspective ?? 'CENTER') : 'MINE'
  const sunday = dayjs(monday).add(6, 'day').format('YYYY-MM-DD')
  const whose = perspective === 'STUDENT' ? student?.id : perspective === 'CENTER' || perspective === 'MINE' ? undefined : search.id
  const calendar = useCalendar(monday, sunday, perspective, whose)
  const publication = usePublication(staff)
  const groups = useGroups({}, staff)
  const teachers = usePeopleOptions('v1/teachers', staff)
  const rooms = useRooms(staff)
  const [slot, setSlot] = useState<SlotTarget | null>(null)
  const [opened, setOpened] = useState<CalendarItem | null>(null)
  const [publishing, setPublishing] = useState(false)
  const [changing, setChanging] = useState<{ item: CalendarItem; drop?: Drop } | null>(null)
  const [adding, setAdding] = useState<NewLessonTarget | null>(null)
  const [students, setStudents] = useState<CalendarItem | null>(null)
  /** The lesson being dragged, and how far below its top it was picked up. */
  const dragged = useRef<{ item: CalendarItem; offset: number } | null>(null)

  const status = publication.data?.status
  const draft = staff && status !== undefined && status !== 'PUBLISHED'
  const editable = draft && canEdit
  const published = staff && status === 'PUBLISHED'
  const movable = (item: CalendarItem) => (published && canChange && item.availableActions.includes('move'))
    || (canPropose && item.state === 'SCHEDULED' && item.date >= isoDate())
  const go = (changes: Partial<typeof search>) =>
    navigate({ to: area === 'guardian' ? '/guardian/program' : '/admin/program', search: { ...search, ...changes }, replace: true })

  const data = calendar.data
  const items = data?.items ?? []
  const backgrounds = data?.background ?? []
  const titles = new Map((data?.resources ?? []).map(resource => [resource.id, resource.title]))
  const days = weekDays(monday, date => items.some(item => item.date === date))
  // Numbered hours (SCH-TT-002) on the days an enabled set lists, in the version in force that day; other days keep free time.
  const dayHours = new Map(days.map(date => [date, hoursOn(data?.grid.hourSets ?? [], date)]))
  const hourDays = days.filter(date => dayHours.get(date)?.length)
  const sameHours = (hours: NumberedHour[] = []) => hours.map(hour => `${hour.startTime}-${hour.endTime}`).join()
  // The gutter names the hours when every day with hours has the same ones; otherwise each day names its own.
  const gutterHours = hourDays.length && hourDays.every(date => sameHours(dayHours.get(date)) === sameHours(dayHours.get(hourDays[0])))
    ? dayHours.get(hourDays[0]) ?? [] : []
  const hours = gridHours(data?.grid.dayStart ?? '15:00', data?.grid.dayEnd ?? '21:00',
    [...items.filter(item => item.startTime && item.endTime), ...hourDays.flatMap(date => dayHours.get(date) ?? [])])
  const hourTitle = (hour: NumberedHour) => `${hourLabel({ firstHour: hour.number })} ${hour.startTime}–${hour.endTime}`
  const height = (hours.to - hours.from) * SCALE
  const top = (time: string) => (toMinutes(time) - hours.from) * SCALE

  const idOptions = perspective === 'GROUP' ? groupOptions(groups.data)
    : perspective === 'TEACHER' ? teachers
      : perspective === 'ROOM' ? (rooms.data ?? []).map(room => ({ id: room.id, title: room.title })) : []

  /** In a draft a click adds a weekly lesson; once published, one lesson on that day (SCH-CHG-001). */
  const addable = editable || (published && canChange)
  const addAt = (date: string, event: MouseEvent<HTMLDivElement>) => {
    if (!addable || event.target !== event.currentTarget) return
    const offset = event.nativeEvent.offsetY / SCALE
    const minutes = Math.min(hours.to - SNAP, hours.from + Math.floor(offset / SNAP) * SNAP)
    const of = (wanted: Perspective) => (perspective === wanted ? search.id : undefined)
    // On a day with numbered hours a click falls on the hour it is in (SCH-TT-002); free-time days snap to a quarter.
    const startTime = hourStartAt(dayHours.get(date) ?? [], hours.from + offset) ?? toTime(minutes)
    const at = { startTime, groupId: of('GROUP'), teacherId: of('TEACHER'), roomId: of('ROOM') }
    if (editable) setSlot({ dayOfWeek: dayOfWeek(date) as never, ...at })
    else setAdding({ date, ...at })
  }
  const startDrag = (item: CalendarItem, event: DragEvent<HTMLButtonElement>) => {
    dragged.current = { item, offset: event.clientY - event.currentTarget.getBoundingClientRect().top }
    event.dataTransfer.effectAllowed = 'move'
    event.dataTransfer.setData('text/plain', item.id)
  }
  const dropAt = (date: string, event: DragEvent<HTMLDivElement>) => {
    const moving = dragged.current
    dragged.current = null
    if (!moving) return
    event.preventDefault()
    const offset = (event.clientY - event.currentTarget.getBoundingClientRect().top - moving.offset) / SCALE
    const length = toMinutes(moving.item.endTime) - toMinutes(moving.item.startTime)
    const minutes = Math.max(hours.from, Math.min(hours.to - length, hours.from + Math.round(offset / SNAP) * SNAP))
    if (Number.isNaN(minutes)) return
    // On a day with numbered hours a lesson lands on the nearest hour start; its dialog keeps its number of hours.
    const startTime = nearestHourStart(dayHours.get(date) ?? [], hours.from + offset) ?? toTime(minutes)
    if (date === moving.item.date && startTime === moving.item.startTime) return
    setChanging({ item: moving.item, drop: { date, startTime } })
  }
  const open = (item: CalendarItem) => {
    if (item.type === 'SLOT_OCCURRENCE' && editable && item.refs.slotId) setSlot({ slotId: item.refs.slotId })
    else setOpened(item)
  }

  const label = (item: CalendarItem) => {
    const people = item.resourceIds.filter(resource => !resource.startsWith('group:')).map(resource => titles.get(resource)).filter(Boolean)
    return [`${item.startTime}–${item.endTime}`, hourLabel(item), item.title, ...people].filter(Boolean).join(' · ')
  }

  return (
    <section className="mv-page mv-program">
      <header className="mv-page__header mv-program__header">
        <div>
          <h1 className="mv-heading-l">{staff ? t('Program') : area === 'guardian' ? t('Lesson program') : t('My program')}</h1>
          <p className="mv-body-s">{staff ? (editable ? t('Program help draft') : published && canChange ? t('Program help changes') : t('Program help')) : area === 'guardian' ? t('Child program help') : t('My program help')}</p>
        </div>
        {staff && publication.data && (
          <div className="mv-program__status">
            <span className={`mv-status ${status === 'PUBLISHED' ? 'mv-status--success' : 'mv-status--info'}`}>
              {status === 'PUBLISHED' ? t('Published') : status === 'COLLECTING' ? t('Collecting constraints') : t('Draft')}
            </span>
            {publication.data.slotsWithHardConflicts > 0 && (
              <span className="mv-status mv-status--danger">{t('Lines with conflicts')}: {publication.data.slotsWithHardConflicts}</span>
            )}
            {publication.data.slotsWithSoftConflicts > 0 && (
              <span className="mv-status mv-status--warning">{t('Lines with hints only')}: {publication.data.slotsWithSoftConflicts}</span>
            )}
            {editable && <Button variant="contained" onClick={() => setPublishing(true)}>{t('Publish')}</Button>}
            {published && hasAuthority('program_changes_view') && (
              <Button onClick={() => navigate({ to: '/admin/program-changes' })}>{t('Changes')}</Button>
            )}
          </div>
        )}
      </header>
      {staff && status === 'PUBLISHED' && publication.data?.publishedAt && (
        <p className="mv-body-s mv-program__note">
          {t('Published on {date} by {name}.', { date: formatDate(publication.data.publishedAt), name: publication.data.publishedBy?.title ?? '' })}
          {' '}{t('Published program help')}
        </p>
      )}

      <div className="mv-program__toolbar">
        <div className="mv-program__week">
          <IconButton aria-label={t('Previous week')} onClick={() => go({ week: dayjs(monday).subtract(7, 'day').format('YYYY-MM-DD') })}>
            <ChevronLeftIcon />
          </IconButton>
          <Button onClick={() => go({ week: undefined })}>{t('This week')}</Button>
          <IconButton aria-label={t('Next week')} onClick={() => go({ week: dayjs(monday).add(7, 'day').format('YYYY-MM-DD') })}>
            <ChevronRightIcon />
          </IconButton>
          <span className="mv-heading-s">{formatDate(monday)} – {formatDate(days.at(-1))}</span>
        </div>
        {staff && (
          <div className="mv-program__view">
            <TextField select size="small" label={t('View')} value={perspective} sx={{ minWidth: 160 }}
              onChange={event => go({ perspective: event.target.value as 'CENTER' | 'GROUP' | 'TEACHER' | 'ROOM', id: undefined })}>
              <MenuItem value="CENTER">{t('Whole center')}</MenuItem>
              <MenuItem value="GROUP">{t('Class')}</MenuItem>
              <MenuItem value="TEACHER">{t('Teacher')}</MenuItem>
              <MenuItem value="ROOM">{t('Room')}</MenuItem>
            </TextField>
            {perspective !== 'CENTER' && (
              <TextField select size="small" label={t(perspective === 'GROUP' ? 'Class' : perspective === 'TEACHER' ? 'Teacher' : 'Room')}
                value={search.id ?? ''} sx={{ minWidth: 200 }} onChange={event => go({ id: Number(event.target.value) })}>
                {idOptions.map(option => <MenuItem key={String(option.id)} value={Number(option.id)}>{option.title}</MenuItem>)}
              </TextField>
            )}
          </div>
        )}
      </div>

      {perspective !== 'CENTER' && perspective !== 'MINE' && !whose ? (
        <p className="mv-body-s">{t('Choose what to show')}</p>
      ) : calendar.isLoading ? (
        <p className="mv-body-s">{t('Loading…')}</p>
      ) : calendar.error ? (
        <p className="mv-body-s">{t('The program could not be loaded')}</p>
      ) : (
        <div className="mv-calendar" style={{ gridTemplateColumns: `${gutterHours.length ? 80 : 56}px repeat(${days.length}, minmax(120px, 1fr))` }}>
          <div className="mv-calendar__corner" />
          {days.map(date => (
            <div key={date} className={`mv-calendar__day-head${date === isoDate() ? ' mv-calendar__day-head--today' : ''}`}>
              {t(DAY_NAMES[dayOfWeek(date)])} <span className="mv-body-s">{formatDate(date).slice(0, 5)}</span>
            </div>
          ))}
          <div className="mv-calendar__hours" style={{ height }}>
            {Array.from({ length: (hours.to - hours.from) / 60 }, (_, index) => (
              <span key={index} style={{ top: index * 60 * SCALE }}>{toTime(hours.from + index * 60)}</span>
            ))}
            {gutterHours.map(hour => (
              <div key={hour.number} className="mv-calendar__band" title={hourTitle(hour)}
                style={{ top: top(hour.startTime), height: (toMinutes(hour.endTime) - toMinutes(hour.startTime)) * SCALE }}>
                {ordinal(hour.number)}<span className="mv-visually-hidden"> {hour.startTime}–{hour.endTime}</span>
              </div>
            ))}
          </div>
          {days.map(date => {
            const closed = backgrounds.filter(entry => entry.date === date && entry.kind === 'CLOSED')
            const blocks = backgrounds.filter(entry => entry.date === date && entry.kind !== 'CLOSED' && entry.startTime && entry.endTime)
            return (
              <div key={date} className={`mv-calendar__day${addable ? ' mv-calendar__day--editable' : ''}`} style={{ height }}
                onClick={event => addAt(date, event)}
                onDragOver={event => { if (dragged.current) event.preventDefault() }}
                onDrop={event => dropAt(date, event)}
                title={editable ? t('Click an empty time to add a lesson') : addable ? t('Click an empty time to add an extra lesson') : undefined}>
                {(dayHours.get(date) ?? []).map(hour => (
                  <div key={`h${hour.number}`} className="mv-calendar__hour"
                    style={{ top: top(hour.startTime), height: (toMinutes(hour.endTime) - toMinutes(hour.startTime)) * SCALE }}>
                    {!gutterHours.length && (
                      <span className="mv-calendar__hour-name" title={hourTitle(hour)}>
                        {ordinal(hour.number)}<span className="mv-visually-hidden"> {hour.startTime}–{hour.endTime}</span>
                      </span>
                    )}
                  </div>
                ))}
                {closed.length > 0 && <div className="mv-calendar__closed">{closed.map(entry => entry.title).join(', ')}</div>}
                {blocks.map((entry, index) => (
                  <div key={`b${index}`} className={`mv-calendar__block mv-calendar__block--${entry.severity === 'HARD' ? 'hard' : 'soft'}`}
                    style={{ top: top(entry.startTime!), height: (toMinutes(entry.endTime!) - toMinutes(entry.startTime!)) * SCALE }}
                    title={entry.title}>
                    <span>{entry.title}</span>
                  </div>
                ))}
                {placeDay(items.filter(item => item.date === date)).map(({ item, lane, lanes }) => {
                  const hard = item.badges.filter(badge => badge.severity === 'HARD')
                  const soft = item.badges.filter(badge => badge.severity === 'SOFT')
                  const canceled = item.state === 'CANCELED'
                  return (
                    <button key={item.id} type="button" onClick={() => open(item)} aria-label={label(item)} title={label(item)}
                      draggable={movable(item)} onDragStart={event => startDrag(item, event)} onDragEnd={() => { dragged.current = null }}
                      className={[
                        'mv-calendar__item', `mv-calendar__item--c${colorOf(item.colorKey ?? item.title)}`,
                        hard.length ? 'mv-calendar__item--hard' : soft.length ? 'mv-calendar__item--soft' : '',
                        canceled ? 'mv-calendar__item--canceled' : '', item.state === 'DRAFT' ? 'mv-calendar__item--draft' : '',
                        movable(item) ? 'mv-calendar__item--movable' : '',
                      ].join(' ')}
                      style={{
                        top: top(item.startTime), height: Math.max(20, (toMinutes(item.endTime) - toMinutes(item.startTime)) * SCALE - 2),
                        left: `calc(${(lane / lanes) * 100}% + 2px)`, width: `calc(${100 / lanes}% - 4px)`,
                      }}>
                      <span className="mv-calendar__time">{item.startTime}–{item.endTime}{item.firstHour != null && ` · ${hourLabel(item)}`}</span>
                      <span className="mv-calendar__title">{item.title}</span>
                      {hard.length > 0 && (
                        <span className="mv-calendar__badge mv-calendar__badge--hard" title={hard.map(badge => t(CONFLICT_NAMES[badge.code] ?? badge.code)).join(', ')}>
                          <ErrorOutlineIcon fontSize="inherit" /> {hard.length}
                        </span>
                      )}
                      {!hard.length && soft.length > 0 && (
                        <span className="mv-calendar__badge mv-calendar__badge--soft" title={soft.map(badge => t(CONFLICT_NAMES[badge.code] ?? badge.code)).join(', ')}>
                          <WarningAmberIcon fontSize="inherit" /> {soft.length}
                        </span>
                      )}
                      {canceled && <span className="mv-calendar__badge">{t('canceled')}</span>}
                    </button>
                  )
                })}
              </div>
            )
          })}
        </div>
      )}
      {!calendar.isLoading && data && !items.length && (perspective === 'CENTER' || perspective === 'MINE' || whose) && (
        <p className="mv-body-s mv-program__note">{editable ? t('No lessons this week yet: click an empty time to add one') : t('No lessons this week')}</p>
      )}

      {slot && <SlotDialog target={slot} onClose={() => setSlot(null)} />}
      {publishing && publication.data && <PublishDialog publication={publication.data} onClose={() => setPublishing(false)} />}
      {students && <LessonStudentsDialog item={students} onClose={() => setStudents(null)} />}
      {adding && <NewLessonDialog target={adding} onClose={() => setAdding(null)} />}
      {changing && <LessonChangeDialog item={changing.item} drop={changing.drop} onClose={() => setChanging(null)} />}
      {opened && (
        <Dialog open onClose={() => setOpened(null)} fullWidth maxWidth="xs" aria-labelledby="lesson-dialog-title">
          <DialogTitle id="lesson-dialog-title">{opened.title}</DialogTitle>
          <DialogContent>
            <p className="mv-body-m">{t(DAY_NAMES[dayOfWeek(opened.date)])} {formatDate(opened.date)}, {opened.startTime}–{opened.endTime}{opened.firstHour != null && ` (${hourLabel(opened)})`}</p>
            <p className="mv-body-s">
              {opened.resourceIds.filter(resource => !resource.startsWith('group:')).map(resource => titles.get(resource)).join(' · ')}
            </p>
            {opened.state === 'CANCELED' && <p className="mv-status mv-status--danger">{t('canceled')}</p>}
            {opened.badges.length > 0 && (
              <ul className="mv-violations">
                {opened.badges.map(badge => (
                  <li key={badge.code} className={`mv-status ${badge.severity === 'HARD' ? 'mv-status--danger' : 'mv-status--warning'}`}>{t(CONFLICT_NAMES[badge.code] ?? badge.code)}</li>
                ))}
              </ul>
            )}
          </DialogContent>
          <DialogActions>
            {staff && opened.type === 'SESSION' && opened.state !== 'CANCELED' && opened.date <= isoDate() && (
              <Button onClick={() => navigate({
                to: '/staff/attendance',
                search: { department: opened.refs.groupId ?? undefined, date: opened.date, session: opened.refs.sessionId ?? undefined },
              })}>
                {t('Attendance')}
              </Button>
            )}
            {published && canChange && opened.state === 'SCHEDULED' && opened.date >= isoDate() && opened.refs.groupId && (
              <Button onClick={() => { setStudents(opened); setOpened(null) }}>{t('Students')}</Button>
            )}
            {movable(opened) && (
              <Button onClick={() => { setChanging({ item: opened }); setOpened(null) }}>{canPropose ? t('Propose a change') : t('Change')}</Button>
            )}
            <Button onClick={() => setOpened(null)}>{t('Close')}</Button>
          </DialogActions>
        </Dialog>
      )}
    </section>
  )
}
