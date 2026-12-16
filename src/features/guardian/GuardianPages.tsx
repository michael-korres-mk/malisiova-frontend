import { useTranslation } from 'react-i18next'
import { formatGrade } from '@/lib/format'
import { useSession } from '@/lib/session'
import ResourceList from '@/components/records/ResourceList'
import type { RecordData } from '@/components/records/types'
import { statusStyle } from '@/features/attendance/status'
import { gradeClass } from '@/features/grades/grades'
import EvaluationCard from '@/features/evaluations/EvaluationCard'

function useChild() {
  const { student } = useSession()
  return { id: student!.id, name: student ? `${student.lastName} ${student.firstName}` : '' }
}

/** Published grades of the selected child, with the average per lesson. */
export function GuardianGrades() {
  const { t } = useTranslation()
  const child = useChild()
  return (
    <ResourceList
      className="mv-page"
      endpoint="assessments"
      path={`assessments/student/${child.id}/grades`}
      paged={false}
      select={data => data.grades ?? []}
      keyFigures={data => (data.averages ?? []).map((average: RecordData) => ({
        value: formatGrade(average.average),
        label: `${average.lesson} · ${t('average of', { count: average.count })}`,
      }))}
      keyFiguresLabel={t('Average per lesson')}
      title={t('Grades')}
      description={child.name}
      rowKey={row => row.assessmentId}
      columns={[
        { key: 'date', title: t('Date'), format: 'date' },
        { key: 'lesson', title: t('Lesson') },
        { key: 'evaluationType', title: t('Test type'), format: 'translate' },
        { key: 'grade', title: t('Grade'), align: 'center', format: value => <span className={`mv-status ${gradeClass(value)}`}>{formatGrade(value)}</span> },
        { key: 'comments', title: t('Comment') },
      ]}
      emptyText={t('No grades yet')}
    />
  )
}

/** Attendance history of the selected child, with the totals of the year. */
export function GuardianAttendance() {
  const { t } = useTranslation()
  const child = useChild()
  return (
    <ResourceList
      className="mv-page"
      endpoint="attendance"
      path={`v1/attendance/students/${child.id}`}
      paged={false}
      select={data => data.records ?? []}
      keyFigures={data => [
        { value: data.totals?.absent ?? 0, label: t('Absences') },
        { value: data.totals?.unjustifiedAbsences ?? 0, label: t('Unjustified') },
        { value: data.totals?.justifiedAbsences ?? 0, label: t('Justified') },
        { value: data.totals?.late ?? 0, label: t('Late arrivals') },
      ]}
      title={t('Attendance')}
      description={child.name}
      columns={[
        { key: 'date', title: t('Date'), format: 'longdate' },
        { key: 'lesson', title: t('Lesson') },
        {
          key: 'status', title: t('Status'),
          format: (value, row) => {
            const style = statusStyle(String(value))
            const Icon = style.icon
            return <span className={`mv-status ${style.css}`}><Icon />{t(String(value))}{row.justified && ` · ${t('justified')}`}</span>
          },
        },
        { key: 'note', title: t('Note') },
      ]}
      emptyText={t('No attendance recorded yet')}
    />
  )
}

/** Evaluations staff have shared with the parents. */
export function GuardianEvaluations() {
  const { t } = useTranslation()
  const child = useChild()
  return (
    <ResourceList
      className="mv-page"
      endpoint="evaluations"
      query={{ student: child.id }}
      paged={false}
      layout="cards"
      renderCard={row => <EvaluationCard evaluation={row} />}
      title={t('Student evaluations')}
      description={child.name}
      emptyText={t('No evaluations shared yet')}
    />
  )
}
