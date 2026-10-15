import { useTranslation } from 'react-i18next'
import TextField from '@mui/material/TextField'
import MenuItem from '@mui/material/MenuItem'
import Pagination from '@mui/material/Pagination'

interface Props {
  page: number
  perPage: number
  total: number
  onPageChange: (page: number) => void
  onPerPageChange: (perPage: number) => void
  perPageOptions?: number[]
  className?: string
}

/** Paging footer shared by lists and tables: rows per page, "x–y of z", page buttons. */
export default function ListPager({ page, perPage, total, onPageChange, onPerPageChange, perPageOptions = [5, 10, 25, 50, 100], className }: Props) {
  const { t } = useTranslation()
  const pageCount = Math.ceil(total / perPage)
  return (
    <div className={['mv-list__footer', className].filter(Boolean).join(' ')}>
      <TextField
        select
        size="small"
        label={t('itemsPerPageText')}
        value={perPage}
        className="mv-list__per-page"
        // A new page size starts again from the first page, so the user never lands past the end.
        onChange={event => {
          onPerPageChange(Number(event.target.value))
          onPageChange(1)
        }}
      >
        {perPageOptions.map(option => <MenuItem key={option} value={option}>{option}</MenuItem>)}
      </TextField>
      {total > 0 && (
        <span className="mv-body-s mv-list__count">
          {t('ShowingEntries', { from: (page - 1) * perPage + 1, to: Math.min(page * perPage, total), entries: total })}
        </span>
      )}
      {pageCount > 0 && (
        <Pagination className="mv-list__pages" page={page} count={pageCount} color="primary" shape="rounded"
          onChange={(_, value) => onPageChange(value)} />
      )}
    </div>
  )
}
