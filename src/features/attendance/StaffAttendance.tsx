import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import Tab from '@mui/material/Tab'
import Tabs from '@mui/material/Tabs'
import { isoDate } from '@/lib/format'
import EntityList from '@/components/entity/EntityList'
import EntityPage from '@/components/entity/EntityPage'
import { useRememberedState } from '@/components/entity/listMemory'
import { useEntityEditor } from '@/components/entity/useEntityEditor'
import type { Entity, FieldConfig, Option } from '@/components/entity/types'
import { useDepartmentOptions, useLessonOptions } from '@/features/academics/schoolOptions'
import {
  justifiable, markAllPresent, recordedCount, sheetPayload, sheetToForm, STATUSES, STATUS_STYLE, type SheetEntry,
} from './status'

const KEY_FIELDS = ['department', 'lesson', 'date']

/** Attendance of a class: the sheet of one lesson on one day, and the totals per student. */
export default function StaffAttendance() {
  const { t } = useTranslation()
  const [tab, setTab] = useState<'sheet' | 'summary'>('sheet')
  // The class, lesson and day being recorded: kept while the user visits other screens.
  const [sheetKey, setSheetKey] = useRememberedState<Entity>('staff-attendance', { date: isoDate() })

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

function AttendanceSheet({ sheetKey, onKeyChange }: { sheetKey: Entity; onKeyChange: (key: Entity) => void }) {
  const { t } = useTranslation()
  const today = isoDate()
  const departments = useDepartmentOptions()
  const lessons = useLessonOptions(sheetKey.department ?? undefined)
  const ready = !!(sheetKey.department && sheetKey.lesson && sheetKey.date)
  const editor = useEntityEditor({
    endpoint: 'attendance',
    loadPath: 'attendance/sheet',
    loadParams: { department: sheetKey.department, lesson: sheetKey.lesson, date: sheetKey.date },
    loadEnabled: ready,
    initial: { ...sheetKey, entries: [] },
    editTransformation: sheet => sheetToForm(sheetKey, sheet),
    dataTransformation: sheetPayload,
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
      noDataText: t('No classes available'), colSize: 4 },
    { id: 'lesson', type: 'select', label: t('Lesson'), options: lessons, required: true, disabled: !sheetKey.department, colSize: 4 },
    { id: 'date', type: 'date', label: t('Date'), required: true, max: today, colSize: 4 },
  ]
  const entries: FieldConfig = {
    id: 'entries', type: 'grid', rowKey: 'studentId', rowLabel: 'studentName',
    noDataText: editor.loading ? t('Loading…') : t('No students in this class'),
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
    <EntityPage
      className=""
      mode="edit"
      editor={editor}
      stay
      successMessage="Attendance saved"
      submitActions={[{ title: 'Save attendance' }]}
      sections={[
        { fields: keyFields, description: ready ? undefined : t('Select class, lesson and date') },
        {
          hidden: !ready,
          fields: [entries],
          summary: entity => `${t('Recorded')}: ${recordedCount(entity.entries)}/${entity.entries?.length ?? 0}`,
          actions: [{ title: 'Mark all present', onClick: entity => ({ ...entity, entries: markAllPresent(entity.entries) }) }],
        },
      ]}
      // Another class, lesson or day is another sheet: its rows load afresh.
      onFieldChange={(field, _value, entity) =>
        field === 'department' ? { ...entity, lesson: null, entries: [] } : KEY_FIELDS.includes(field) ? { ...entity, entries: [] } : entity}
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
  const departments = useDepartmentOptions()
  return (
    <EntityList
      endpoint="attendance"
      paged={false}
      path={filters => `attendance/department/${filters.department}/summary`}
      filters={[{ id: 'department', type: 'select', label: t('Class'), options: departments, required: true, autoSelect: true,
        noDataText: t('No classes available'), colSize: 4 }]}
      filterValues={{ department }}
      onFiltersChange={values => onDepartmentChange(values.department)}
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
