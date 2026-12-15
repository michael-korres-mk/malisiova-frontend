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
import { useDepartmentOptions, useLessonOptions, useSchoolYearFilter } from '@/features/academics/schoolOptions'
import {
  justifiable, markAllPresent, recordedCount, sheetPayload, sheetToForm, STATUSES, STATUS_STYLE, type SheetEntry,
} from './status'
import { tKey } from '@/lib/i18n'

const KEY_FIELDS = ['department', 'lesson', 'date']

/** Attendance of a class: the sheet of one lesson on one day, and the totals per student. */
export default function StaffAttendance() {
  const { t } = useTranslation()
  const [tab, setTab] = useState<'sheet' | 'summary'>('sheet')
  // The class, lesson and day being recorded are kept in the URL (?department=…&lesson=…&date=…); the day defaults to today.
  const search = attendanceSearchSchema.parse(useSearch({ strict: false }))
  const navigate = useNavigate()
  const sheetKey: RecordData = { department: search.department ?? null, lesson: search.lesson ?? null, date: search.date ?? isoDate() }
  const setSheetKey = (key: RecordData) => navigate({
    to: '/staff/attendance',
    search: { department: key.department ?? undefined, lesson: key.lesson ?? undefined, date: key.date && key.date !== isoDate() ? key.date : undefined },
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
        : <ClassTotals department={sheetKey.department} onDepartmentChange={department => setSheetKey({ ...sheetKey, department, lesson: null })} />}
    </section>
  )
}

function AttendanceSheet({ sheetKey, onKeyChange }: { sheetKey: RecordData; onKeyChange: (key: RecordData) => void }) {
  const { t } = useTranslation()
  const today = isoDate()
  const departments = useDepartmentOptions()
  const lessons = useLessonOptions(sheetKey.department ?? undefined)
  const ready = !!(sheetKey.department && sheetKey.lesson && sheetKey.date)
  const editor = useRecordForm({
    endpoint: 'attendance',
    loadPath: 'attendance/sheet',
    loadParams: { department: sheetKey.department, lesson: sheetKey.lesson, date: sheetKey.date },
    loadEnabled: ready,
    initial: { ...sheetKey, entries: [] },
    toForm: sheet => sheetToForm(sheetKey, sheet),
    toRequest: sheetPayload,
    savePath: 'attendance/sheet',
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
    { id: 'lesson', type: 'select', label: t('Lesson'), options: lessons, required: true, disabled: !sheetKey.department, colSize: 4 },
    { id: 'date', type: 'date', label: t('Date'), required: true, max: today, colSize: 4 },
  ]
  const entries: FieldConfig = {
    id: 'entries', type: 'grid', rowKey: 'studentId', rowLabel: 'studentName',
    emptyText: editor.loading ? t('Loading…') : t('No students in this class'),
    validate: rows => (recordedCount(rows as SheetEntry[]) ? '' : t('Record at least one student')),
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
        { fields: keyFields, description: ready ? undefined : t('Select class, lesson and date') },
        {
          hidden: !ready,
          fields: [entries],
          summary: record => `${t('Recorded')}: ${recordedCount(record.entries)}/${record.entries?.length ?? 0}`,
          actions: [{ title: tKey('Mark all present'), onClick: record => ({ ...record, entries: markAllPresent(record.entries) }) }],
        },
      ]}
      // Another class, lesson or day is another sheet: its rows load afresh.
      onFieldChange={(field, _value, record) =>
        field === 'department' ? { ...record, lesson: null, entries: [] } : KEY_FIELDS.includes(field) ? { ...record, entries: [] } : record}
      onEdit={(field, value) => {
        if (!KEY_FIELDS.includes(field)) return
        onKeyChange({ ...sheetKey, [field]: value, ...(field === 'department' ? { lesson: null } : {}) })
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
      path={filters => `attendance/department/${filters.department}/summary`}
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
