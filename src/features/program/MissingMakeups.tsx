import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import Button from '@mui/material/Button'
import Table from '@mui/material/Table'
import TableBody from '@mui/material/TableBody'
import TableCell from '@mui/material/TableCell'
import TableHead from '@mui/material/TableHead'
import TableRow from '@mui/material/TableRow'
import api from '@/lib/api'
import { formatDate } from '@/lib/format'
import { useSession } from '@/lib/session'
import { PROGRAM_KEY } from './queries'
import { dayOfWeek } from './layout'
import NewLessonDialog, { type SessionView } from './NewLessonDialog'
import { DAY_NAMES } from './texts'

/**
 * Canceled lessons of the current school year without a makeup, oldest first (SCH-MKP-001), so none is forgotten; the
 * secretariat schedules the makeup from here, with free times to choose from.
 */
export default function MissingMakeups() {
  const { t } = useTranslation()
  const { hasAuthority } = useSession()
  const canChange = hasAuthority('program_changes_edit')
  const missing = useQuery({
    queryKey: [PROGRAM_KEY, 'makeups', 'missing'],
    queryFn: async () => (await api.get<SessionView[]>('v1/program/makeups/missing')).data,
  })
  const [making, setMaking] = useState<SessionView | null>(null)
  const lines = missing.data ?? []
  return (
    <section className="mv-page mv-changes">
      <header className="mv-page__header">
        <div>
          <h1 className="mv-heading-l">{t('Missing makeups')}</h1>
          <p className="mv-body-s">{t('Missing makeups help')}</p>
        </div>
      </header>
      {missing.isLoading ? <p className="mv-body-s">{t('Loading…')}</p>
        : missing.error ? <p className="mv-body-s">{t('The list could not be loaded')}</p>
          : !lines.length ? <p className="mv-body-s">{t('Every canceled lesson has a makeup')}</p> : (
            <Table size="small" className="mv-table" aria-label={t('Missing makeups')}>
              <TableHead>
                <TableRow>
                  <TableCell>{t('Canceled lesson')}</TableCell><TableCell>{t('Class')}</TableCell><TableCell>{t('Lesson')}</TableCell>
                  <TableCell>{t('Teacher')}</TableCell><TableCell>{t('Why it was canceled')}</TableCell><TableCell />
                </TableRow>
              </TableHead>
              <TableBody>
                {lines.map(session => (
                  <TableRow key={session.id}>
                    <TableCell>{t(DAY_NAMES[dayOfWeek(session.date)])} {formatDate(session.date)}, {session.startTime}–{session.endTime}</TableCell>
                    <TableCell>{session.group.title}</TableCell>
                    <TableCell>{session.lesson.title}</TableCell>
                    <TableCell>{session.teacher.title}</TableCell>
                    <TableCell>{session.cancelReason ?? '—'}</TableCell>
                    <TableCell align="right">
                      {canChange && <Button size="small" onClick={() => setMaking(session)}>{t('Schedule makeup')}</Button>}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
      {making && <NewLessonDialog target={{ makeupFor: making }} onClose={() => setMaking(null)} />}
    </section>
  )
}
