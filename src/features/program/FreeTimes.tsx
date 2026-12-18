import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import dayjs from 'dayjs'
import Button from '@mui/material/Button'
import ToggleButton from '@mui/material/ToggleButton'
import ToggleButtonGroup from '@mui/material/ToggleButtonGroup'
import api from '@/lib/api'
import { formatDate, isoDate } from '@/lib/format'
import type { components } from '@/api/v1'
import { PROGRAM_KEY } from './queries'
import { dayOfWeek } from './layout'
import { CONFLICT_NAMES, DAY_NAMES } from './texts'
import { hourTimes } from './hours'

export type SuggestionView = components['schemas']['SuggestionView']
type SuggestionMode = components['schemas']['SuggestionMode']

/** Which lesson to find times for: an existing one, or a new one of a group. */
export interface FreeTimesFor {
  sessionId?: number | null
  slotId?: number | null
  occurrenceDate?: string | null
  groupId?: number | null
  lessonId?: number | null
  teacherId?: number | null
  minutes?: number | null
}

/** Days searched at a time; the API takes at most 31. */
const SPAN = 14
/** Times shown per day, so that several days can be compared. */
const PER_DAY = 4

/**
 * Free times for a lesson (plan D9), best first: no hard conflict for its teacher, students and room, fewest hints,
 * nearest first; with a free room big enough. Searched on request, two weeks at a time from a day; picking one fills
 * the dialog's day, times and room.
 */
export default function FreeTimes({ lesson, near, onPick }: { lesson: FreeTimesFor; near: string; onPick: (time: SuggestionView) => void }) {
  const { t } = useTranslation()
  const today = isoDate()
  const [from, setFrom] = useState<string | null>(null)
  // Numbered hours or free times; unset, the API picks per day (hours on a day with a default set of hours).
  const [mode, setMode] = useState<SuggestionMode | null>(null)
  const to = from ? dayjs(from).add(SPAN - 1, 'day').format('YYYY-MM-DD') : ''
  const params = Object.fromEntries(Object.entries({ ...lesson, from, to, limit: 50, perDay: PER_DAY, mode }).filter(([, value]) => value != null && value !== ''))
  const times = useQuery({
    queryKey: [PROGRAM_KEY, 'suggestions', params],
    queryFn: async () => (await api.get<SuggestionView[]>('v1/program/suggestions', { params })).data,
    enabled: from != null,
  })
  const start = near > today ? near : today
  const days = new Map<string, SuggestionView[]>()
  for (const time of [...(times.data ?? [])].sort((a, b) => `${a.date}${a.startTime}`.localeCompare(`${b.date}${b.startTime}`))) {
    const day = days.get(time.date) ?? []
    if (day.length < PER_DAY) days.set(time.date, [...day, time])
  }
  return (
    <div className="mv-free-times" aria-label={t('Free times')} role="region">
      {from == null ? (
        <Button size="small" onClick={() => setFrom(start)}>{t('Find free times')}</Button>
      ) : (
        <>
          <div className="mv-free-times__head">
            <span className="mv-body-s">{t('Free times from {from} to {to}', { from: formatDate(from), to: formatDate(to) })}</span>
            <Button size="small" onClick={() => setFrom(dayjs(from).add(SPAN, 'day').format('YYYY-MM-DD'))}>{t('Two weeks later')}</Button>
            {/* The choice is offered once the center's numbered hours show up (SCH-TT-002). */}
            {(mode != null || times.data?.some(time => time.firstHour != null)) && (
              <ToggleButtonGroup exclusive size="small" value={mode} onChange={(_, value: SuggestionMode | null) => setMode(value)}
                aria-label={t('Search by')} sx={{ '& .MuiToggleButton-root': { textTransform: 'none', py: 0.25 } }}>
                <ToggleButton value="HOURS">{t('By hours')}</ToggleButton>
                <ToggleButton value="FREE">{t('Free time')}</ToggleButton>
              </ToggleButtonGroup>
            )}
          </div>
          {times.isLoading ? <p className="mv-body-s">{t('Loading…')}</p>
            : times.error ? <p className="mv-body-s">{t('Free times could not be found')}</p>
              : !times.data?.length ? <p className="mv-body-s">{t('No free time in these days')}</p> : (
                <ul className="mv-free-times__list">
                  {[...days].map(([date, found]) => (
                    <li key={date}>
                      <span className="mv-free-times__day">{t(DAY_NAMES[dayOfWeek(date)])} {formatDate(date).slice(0, 5)}</span>
                      {found.map(time => {
                        const hints = time.softCodes.map(code => t(CONFLICT_NAMES[code] ?? code)).join(', ')
                        const when = hourTimes(time)
                        return (
                          <Button key={`${time.startTime}-${time.room?.id ?? ''}`} size="small" variant="outlined"
                            color={hints ? 'warning' : 'primary'} title={hints || undefined} onClick={() => onPick(time)}
                            aria-label={`${t(DAY_NAMES[dayOfWeek(date)])} ${formatDate(date)}, ${when}${time.room ? `, ${time.room.title}` : ''}${hints ? ` (${hints})` : ''}`}>
                            {when}{time.room && ` · ${time.room.title}`}
                          </Button>
                        )
                      })}
                    </li>
                  ))}
                </ul>
              )}
        </>
      )}
    </div>
  )
}
