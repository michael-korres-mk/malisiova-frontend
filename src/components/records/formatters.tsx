import type { ReactNode } from 'react'
import CheckIcon from '@mui/icons-material/Check'
import CloseIcon from '@mui/icons-material/Close'
import i18n from '@/lib/i18n'
import { formatDate, formatDateTime, formatLongDate, translate } from '@/lib/format'
import RichText from '@/components/common/RichText'
import type { ColumnConfig, RecordData } from './types'
import { valueAt } from './fields'

/** Renders one cell from its column metadata. */
export function renderCell(column: ColumnConfig, row: RecordData): ReactNode {
  const value = valueAt(row, column.key)
  if (typeof column.format === 'function') return column.format(value, row)
  switch (column.format) {
    case 'date':
      return formatDate(value)
    case 'datetime':
      return formatDateTime(value)
    case 'longdate':
      return formatLongDate(value)
    case 'translate':
      return translate(value)
    case 'boolean':
      return i18n.t(value ? 'enabled' : 'disabled')
    case 'yesno':
      return value
        ? <CheckIcon fontSize="small" color="success" titleAccess={i18n.t('Yes')} />
        : <CloseIcon fontSize="small" color="disabled" titleAccess={i18n.t('No')} />
    case 'html':
      return <RichText html={value as string} />
    default:
      return value == null ? '' : String(value)
  }
}
