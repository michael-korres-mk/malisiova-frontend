import { useState } from 'react'
import { useNavigate, useSearch } from '@tanstack/react-router'
import { useTranslation } from 'react-i18next'
import Tab from '@mui/material/Tab'
import Tabs from '@mui/material/Tabs'
import { isoDate } from '@/lib/format'
import { attendanceSearchSchema } from './search'
import ResourceList from '@/components/records/ResourceList'
import RecordForm from '@/components/records/RecordForm'
import { useRecordForm } from '@/components/records/useRecordForm'
import type { RecordData, FieldConfig, Option } from '@/components/records/types'
import { useDepartmentOptions, useSchoolYearFilter } from '@/features/academics/schoolOptions'
import { dayLessonOptions, useDayLessons } from './dayLessons'
import {
  justifiable, markAllPresent, recordedCount, sheetPayload, sheetToForm, STATUSES, STATUS_STYLE, type SheetEntry,
} from './status'
import { tKey } from '@/lib/i18n'

const KEY_FIELDS = ['department', 'date', 'session']

/** Attendance of a class: the sheet of one lesson on one day, and the totals per student. */
export default function StaffAttendance() {
  const { t } = useTranslation()
  const [tab, setTab] = useState<'sheet' | 'summary'>('sheet')
  // The group, day and lesson being recorded are kept in the URL (?department=…&date=…&session=…); the day defaults to today.
  const search = attendanceSearchSchema.parse(useSearch({ strict: false }))
  const navigate = useNavigate()
  const sheetKey: RecordData = { department: search.department ?? null, date: search.date ?? isoDate(), session: search.session ?? null }
  const setSheetKey = (key: RecordData) => navigate({
    to: '/staff/attendance',
    search: { department: key.department ?? undefined, date: key.date && key.date !== isoDate() ? key.date : undefined,
      session: key.session ?? undefined },
    replace: true,
  })

  return (
    <section className="mv-page">
      <header className="mv-page__header">
        <h1 className="mv-heading-l">{t('Attendance')}</h1>
        <p className="mv-body-s">{t('Attendance help')}</p>
      </header>

      <Tabs value={tab} onChange={(_, value) => setTab(value)} className="mv-mb-6">
        <Tab value="sheet" label={t('Take attendance')} />
        <Tab value="summary" label={t('Class totals')} />
      </Tabs>

      {tab === 'sheet'
        ? <AttendanceSheet sheetKey={sheetKey} onKeyChange={setSheetKey} />
        : <ClassTotals department={sheetKey.department} onDepartmentChange={department => setSheetKey({ ...sheetKey, department, session: null })} />}
    </section>
  )
}

function AttendanceSheet({ sheetKey, onKeyChange }: { sheetKey: RecordData; onKeyChange: (key: RecordData) => void }) {
  const { t } = useTranslation()
  const today = isoDate()
  const departments = useDepartmentOptions()
  const dayLessons = useDayLessons(sheetKey.department, sheetKey.date)
  const lessons = dayLessonOptions(dayLessons.data, t)
  const ready = !!(sheetKey.department && sheetKey.date && sheetKey.session)
  const editor = useRecordForm({
    endpoint: 'attendance',
    loadPath: `v1/attendance/lessons/${sheetKey.session}`,
    loadEnabled: ready,
    initial: { ...sheetKey, held: true, entries: [] },
    toForm: sheet => sheetToForm(sheetKey, sheet),
    toRequest: sheetPayload,
    savePath: `v1/attendance/lessons/${sheetKey.session}`,
    saveMethod: 'put',
    applyResponse: true,
  })

  const statusOptions: Option[] = STATUSES.map(status => {
    const Icon = STATUS_STYLE[status].icon
    return { id: status, title: t(status), icon: <Icon fontSize="small" sx={{ mr: 0.5 }} />, selectedClassName: STATUS_STYLE[status].choice }
  })
  const keyFields: FieldConfig[] = [
    { id: 'department', type: 'select', label: t('Class'), options: departments, required: true, autoSelect: true,
      emptyText: t('No classes available'), colSize: 4 },
    { id: 'date', type: 'date', label: t('Date'), required: true, max: today, colSize: 4 },
    { id: 'session', type: 'select', label: t('Lesson'), options: lessons, required: true, autoSelect: true,
      disabled: !sheetKey.department, emptyText: dayLessons.isLoading ? t('Loading…') : t('No lessons that day'), colSize: 4 },
  ]
  const held: FieldConfig = { id: 'held', type: 'switch', label: t('The lesson was held'), optionLabel: t('The lesson was held'),
    hint: t('Lesson held help') }
  const entries: FieldConfig = {
    id: 'entries', type: 'grid', rowKey: 'studentId', rowLabel: 'studentName',
    emptyText: editor.loading ? t('Loading…') : t('No students in this class'),
    validate: (rows, record) => (record.held === false || recordedCount(rows as SheetEntry[]) ? '' : t('Record at least one student')),
    columns: [
      { id: 'studentName', type: 'text', label: t('Student'), readonly: true, width: 'minmax(160px, 1.2fr)' },
      { id: 'status', type: 'choice', label: t('Status'), options: statusOptions, width: 'auto' },
      { id: 'justified', type: 'checkbox', label: t('Justified'), optionLabel: t('Justified'), width: 'auto',
        disabledWhen: row => !justifiable(row.status) },
      { id: 'note', type: 'text', label: t('Note (optional)'), placeholder: t('Note (optional)'), maxLength: 500,
        width: 'minmax(160px, 1fr)' },
    ],
  }

  return (
    <RecordForm
      className=""
      mode="edit"
      editor={editor}
      stay
      successMessage={tKey('Attendance saved')}
      submitActions={[{ title: tKey('Save attendance') }]}
      groups={[
        { fields: keyFields, description: ready ? undefined : t('Select class, date and lesson') },
        { hidden: !ready, fields: [held] },
        {
          hidden: !ready || editor.record.held === false,
          fields: [entries],
          summary: record => `${t('Recorded')}: ${recordedCount(record.entries)}/${record.entries?.length ?? 0}`,
          actions: [{ title: tKey('Mark all present'), onClick: record => ({ ...record, entries: markAllPresent(record.entries) }) }],
        },
      ]}
      // Another group, day or lesson is another sheet: its rows load afresh.
      onFieldChange={(field, _value, record) =>
        field === 'department' || field === 'date' ? { ...record, session: null, entries: [] }
          : KEY_FIELDS.includes(field) ? { ...record, entries: [] } : record}
      onEdit={(field, value) => {
        if (!KEY_FIELDS.includes(field)) return
        onKeyChange({ ...sheetKey, [field]: value, ...(field === 'department' || field === 'date' ? { session: null } : {}) })
      }}
    />
  )
}

/** Late arrivals and absences per student of a class, over the school year. */
function ClassTotals({ department, onDepartmentChange }: { department?: number; onDepartmentChange: (id: number) => void }) {
  const { t } = useTranslation()
  // Earlier years' totals: a group of that year (the sheet itself is always the current year's).
  const [schoolYear, setSchoolYear] = useState<number | undefined>()
  const departments = useDepartmentOptions(schoolYear)
  const yearFilter = useSchoolYearFilter()
  return (
    <ResourceList
      endpoint="attendance"
      paged={false}
      path={filters => `v1/attendance/groups/${filters.department}/summary`}
      filters={[yearFilter, { id: 'department', type: 'select', label: t('Class'), options: departments, required: true, autoSelect: true,
        emptyText: t('No classes available'), colSize: 4, resetWith: 'schoolYear' }]}
      filterValues={{ schoolYear, department }}
      onFiltersChange={values => {
        setSchoolYear(values.schoolYear)
        onDepartmentChange(values.department)
      }}
      prompt={t('Select a class')}
      rowKey={row => row.studentId}
      columns={[
        { key: 'studentName', title: t('Student') },
        { key: 'totals.late', title: t('LATE'), align: 'center' },
        { key: 'totals.absent', title: t('Absences'), align: 'center' },
        { key: 'totals.justifiedAbsences', title: t('Justified'), align: 'center' },
        {
          key: 'totals.unjustifiedAbsences', title: t('Unjustified'), align: 'center',
          format: value => <span className={`mv-status ${value ? 'mv-status--absent' : 'mv-status--neutral'}`}>{String(value ?? 0)}</span>,
        },
      ]}
      emptyText={t('No students in this class')}
    />
  )
}
