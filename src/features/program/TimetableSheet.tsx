import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import Button from '@mui/material/Button'
import MenuItem from '@mui/material/MenuItem'
import TextField from '@mui/material/TextField'
import PrintOutlined from '@mui/icons-material/PrintOutlined'
import api from '@/lib/api'
import type { components } from '@/api/v1'
import { hourRange, ordinal } from './hours'
import { PROGRAM_KEY, useHourSets } from './queries'
import { DAY_NAMES } from './texts'
import { cellsOf } from './sheetCells'

type SheetView = components['schemas']['TimetableSheetView']
type SheetLine = components['schemas']['SheetLine']
type SheetPerspective = components['schemas']['SheetPerspective']

const PERSPECTIVES: Record<SheetPerspective, string> = { TEACHER: 'By teacher', ROOM: 'By room', GROUP: 'By group' }

const today = () => new Date().toLocaleDateString('sv-SE')

/**
 * The center's timetable sheet ("ωρολόγιο", SCH-TT-002): teachers (or rooms, groups) × days × numbered hours on a
 * date, with the group's short code in each cell and the lessons at other times listed under it. Printable.
 */
export default function TimetableSheet() {
  const { t } = useTranslation()
  const sets = useHourSets()
  const [setId, setSetId] = useState<number | ''>('')
  const [date, setDate] = useState(today)
  const [perspective, setPerspective] = useState<SheetPerspective>('TEACHER')
  const sheet = useQuery({
    queryKey: [PROGRAM_KEY, 'sheet', setId, date, perspective],
    queryFn: async () => (await api.get<SheetView>('v1/program/sheet', {
      params: { ...(setId ? { hourSetId: setId } : {}), ...(date ? { date } : {}), perspective },
    })).data,
  })
  const data = sheet.data
  const numbers = data?.hours.map(hour => hour.number) ?? []
  const describe = (line: SheetLine) => [line.lesson.title, line.teacher.title, line.room?.title].filter(Boolean).join(' · ')
  const owner = (title: string | undefined) => title ?? t('No room')

  return (
    <section className="mv-page mv-sheet">
      <header className="mv-page__header">
        <div>
          <h1 className="mv-heading-l">{t('Timetable sheet')}</h1>
          <p className="mv-body-s">{t('Timetable sheet help')}</p>
        </div>
        <Button variant="outlined" startIcon={<PrintOutlined />} onClick={() => window.print()} className="mv-no-print">{t('Print')}</Button>
      </header>
      <div className="mv-sheet__filters mv-no-print">
        <TextField select size="small" label={t('Hours')} value={setId === '' ? (data?.hourSet.id ?? '') : setId}
          onChange={event => setSetId(Number(event.target.value))}>
          {(sets.data ?? []).map(set => <MenuItem key={set.id} value={set.id}>{set.name}</MenuItem>)}
        </TextField>
        <TextField type="date" size="small" label={t('On')} value={date} onChange={event => setDate(event.target.value)}
          slotProps={{ inputLabel: { shrink: true } }} />
        <TextField select size="small" label={t('Rows')} value={perspective} onChange={event => setPerspective(event.target.value as SheetPerspective)}>
          {(Object.keys(PERSPECTIVES) as SheetPerspective[]).map(key => <MenuItem key={key} value={key}>{t(PERSPECTIVES[key])}</MenuItem>)}
        </TextField>
      </div>
      {sheet.isLoading ? <p className="mv-body-s">{t('Loading…')}</p>
        : sheet.error || !data ? <p className="mv-body-s">{t('The sheet could not be loaded')}</p> : (
          <>
            <p className="mv-body-s mv-sheet__title">{t('{{set}} on {{date}}', { set: data.hourSet.title, date: data.date })}</p>
            {!numbers.length ? <p className="mv-body-s">{t('No hours on this date')}</p> : (
              <div className="mv-sheet__scroll">
                <table className="mv-sheet__grid" aria-label={t('Timetable sheet')}>
                  <thead>
                    <tr>
                      <th rowSpan={2} scope="col">{t(PERSPECTIVES[data.perspective])}</th>
                      {data.days.map(day => <th key={day} colSpan={numbers.length} scope="colgroup">{t(DAY_NAMES[day])}</th>)}
                    </tr>
                    <tr>
                      {data.days.flatMap(day => data.hours.map(hour => (
                        <th key={`${day}-${hour.number}`} scope="col" title={`${hour.startTime}–${hour.endTime}`}>{ordinal(hour.number)}</th>
                      )))}
                    </tr>
                  </thead>
                  <tbody>
                    {!data.rows.length && (
                      <tr><td colSpan={1 + data.days.length * numbers.length}>{t('No lessons by these hours')}</td></tr>
                    )}
                    {data.rows.map(row => (
                      <tr key={row.ref?.id ?? 'none'}>
                        <th scope="row">{owner(row.ref?.title)}</th>
                        {data.days.flatMap(day => cellsOf(row.lines.filter(line => line.dayOfWeek === day), numbers).map(cell => (
                          <td key={`${day}-${cell.hour}`} colSpan={cell.span} className={cell.lines.length > 1 ? 'mv-sheet__clash' : undefined}
                            title={cell.lines.map(line => `${hourRange(line)} ${line.startTime}–${line.endTime} ${line.group.title} · ${describe(line)}`).join('\n')}>
                            {cell.lines.map(line => (
                              <span key={line.slotId} className="mv-sheet__cell">
                                <strong>{line.groupCode ?? line.group.title}</strong>
                                <small>{data.perspective === 'TEACHER' ? line.lesson.title : line.teacher.title}</small>
                              </span>
                            ))}
                          </td>
                        )))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
            <h2 className="mv-heading-s">{t('Off the hours')}</h2>
            {!data.offHours.length ? <p className="mv-body-s">{t('Every weekly lesson is on these hours')}</p> : (
              <ul className="mv-sheet__off" aria-label={t('Off the hours')}>
                {data.offHours.map(line => (
                  <li key={line.slotId}>
                    {t(DAY_NAMES[line.dayOfWeek])} {line.startTime}–{line.endTime}: {line.groupCode ?? line.group.title} · {describe(line)}
                  </li>
                ))}
              </ul>
            )}
          </>
        )}
    </section>
  )
}
