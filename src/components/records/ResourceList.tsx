import { useState, type ReactNode } from 'react'
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useNavigate, useSearch } from '@tanstack/react-router'
import {
  createColumnHelper, rowPaginationFeature, rowSortingFeature, tableFeatures, useTable,
  type PaginationState, type SortingState,
} from '@tanstack/react-table'
import { useTranslation } from 'react-i18next'
import Button from '@mui/material/Button'
import Table from '@mui/material/Table'
import TableBody from '@mui/material/TableBody'
import TableCell from '@mui/material/TableCell'
import TableHead from '@mui/material/TableHead'
import TablePagination from '@mui/material/TablePagination'
import TableRow from '@mui/material/TableRow'
import TableSortLabel from '@mui/material/TableSortLabel'
import LinearProgress from '@mui/material/LinearProgress'
import Grid from '@mui/material/Grid'
import Dialog from '@mui/material/Dialog'
import DialogActions from '@mui/material/DialogActions'
import DialogContent from '@mui/material/DialogContent'
import DialogTitle from '@mui/material/DialogTitle'
import useMediaQuery from '@mui/material/useMediaQuery'
import AddIcon from '@mui/icons-material/Add'
import ContentCopyOutlinedIcon from '@mui/icons-material/ContentCopyOutlined'
import VisibilityOutlinedIcon from '@mui/icons-material/VisibilityOutlined'
import EditOutlinedIcon from '@mui/icons-material/EditOutlined'
import DeleteOutlineIcon from '@mui/icons-material/DeleteOutline'
import api, { apiErrorMessage, type Page } from '@/lib/api'
import { theme } from '@/lib/theme'
import BackLink from '@/components/common/BackLink'
import { ButtonLink } from '@/components/common/ButtonLink'
import ErrorSummary from '@/components/common/ErrorSummary'
import FieldInput from './FieldInput'
import { renderCell } from './formatters'
import { valueAt } from './fields'
import type { ColumnConfig, FieldConfig, KeyFigure, LinkTarget, RecordData, RowAction } from './types'

export interface ResourceListProps {
  /** API resource, e.g. "announcements": rows are deleted at `${endpoint}/${id}`; saving it refreshes the list. */
  endpoint: string
  /** Where the rows come from (default: `${endpoint}/search` when paged, else `endpoint`), possibly built from the filters. */
  path?: string | ((filters: RecordData) => string)
  /** Server-paged Spring page (default), or one response holding every row. */
  paged?: boolean
  /** Non-paged: picks the rows out of the response (default: the response is the array of rows). */
  select?: (data: RecordData) => RecordData[]
  /** Key figures shown above the rows, taken from the whole response (e.g. averages, totals). */
  keyFigures?: (data: RecordData) => KeyFigure[]
  keyFiguresLabel?: string
  title?: string
  /** Text under the title. */
  description?: string
  columns?: ColumnConfig[]
  /** A table (default) or one card per row, drawn by renderCard. */
  layout?: 'table' | 'cards'
  renderCard?: (row: RecordData) => ReactNode
  rowKey?: (row: RecordData) => string | number
  /** Fixed query parameters (e.g. { school: 1 } or { student: 5 }). */
  query?: Record<string, unknown>
  /**
   * Filter fields shown above the rows; their values are sent as query parameters and kept in the page's URL (so
   * they survive a reload and can be shared as a link). Nothing is loaded while a required filter is empty (`prompt`
   * is shown instead).
   */
  filters?: FieldConfig[]
  /** Controlled filter values, for a page that keeps them itself (it then also handles onFiltersChange). */
  filterValues?: RecordData
  onFiltersChange?: (values: RecordData) => void
  prompt?: string
  /** "New" button target and title. */
  createLink?: LinkTarget
  createTitle?: string
  backLink?: LinkTarget
  /** Row actions: view / edit / copy links, delete, and any extra action. */
  viewLink?: (row: RecordData) => LinkTarget
  viewTitle?: string
  editLink?: (row: RecordData) => LinkTarget
  /** Opens a new record that starts as a copy of this row. */
  copyLink?: (row: RecordData) => LinkTarget
  allowDelete?: boolean
  rowActions?: RowAction[]
  defaultSort?: { key: string; order: 'asc' | 'desc' }
  pageSize?: number
  emptyText?: string
  className?: string
  /** Extra content between the filters and the rows. */
  children?: ReactNode
}

const PAGE_SIZES = [5, 10, 25, 50, 100]
const features = tableFeatures({ rowSortingFeature, rowPaginationFeature })
const columnHelper = createColumnHelper<typeof features, RecordData>()

const hasValue = (value: unknown) => value != null && value !== '' && !(Array.isArray(value) && !value.length)

/**
 * List of an API resource: a TanStack Table over the rows TanStack Query loads (a server-paged and server-sorted
 * Spring page, or every row of one response), drawn as a Material UI table, stacked rows on phones, or cards.
 */
export default function ResourceList({
  endpoint, path, paged = true, select, keyFigures, keyFiguresLabel, title, description, columns = [], layout = 'table',
  renderCard, rowKey = row => row.id ?? JSON.stringify(row), query = {}, filters = [], filterValues, onFiltersChange,
  prompt, createLink, createTitle, backLink, viewLink, viewTitle, editLink, copyLink, allowDelete, rowActions = [],
  defaultSort = { key: 'id', order: 'desc' }, pageSize = 10, emptyText, className, children,
}: ResourceListProps) {
  const { t } = useTranslation()
  const queryClient = useQueryClient()
  const navigate = useNavigate()
  const search = useSearch({ strict: false }) as RecordData
  const phone = useMediaQuery(theme.breakpoints.down('sm'))
  const [pagination, setPagination] = useState<PaginationState>({ pageIndex: 0, pageSize })
  const [sorting, setSorting] = useState<SortingState>([{ id: defaultSort.key, desc: defaultSort.order === 'desc' }])
  const [deleteId, setDeleteId] = useState<number | null>(null)
  const [busyAction, setBusyAction] = useState(false)
  const values: RecordData = filterValues ?? Object.fromEntries(filters.map(filter => [filter.id, search[filter.id]]))

  const activeFilters = filters.filter(field => !field.hidden && (!field.visibleWhen || hasValue(values[field.visibleWhen])))
  const waiting = activeFilters.some(field => field.required && !hasValue(values[field.id]))
    || filters.some(field => field.required && field.visibleWhen && !hasValue(values[field.visibleWhen]))
  const sort = sorting[0]
  const params = {
    ...query,
    ...Object.fromEntries(Object.entries(values).filter(([, value]) => hasValue(value))),
    ...(paged ? { page: pagination.pageIndex, size: pagination.pageSize, sort: `${sort.id},${sort.desc ? 'desc' : 'asc'}` } : {}),
  }
  const source = typeof path === 'function' ? path(values) : path ?? (paged ? `${endpoint}/search` : endpoint)
  const listQuery = useQuery({
    queryKey: ['records', endpoint, source, params],
    queryFn: async () => (await api.get<unknown>(source, { params })).data,
    enabled: !waiting,
    placeholderData: keepPreviousData,
  })
  const data = waiting ? undefined : listQuery.data
  const rows: RecordData[] = !data ? [] : paged ? (data as Page<RecordData>).content ?? []
    : select ? select(data as RecordData) : Array.isArray(data) ? data : []
  const total = paged ? (data as Page<RecordData> | undefined)?.totalElements ?? 0 : rows.length
  const figures = data && keyFigures ? keyFigures(data as RecordData) : []
  const empty = !waiting && !rows.length && !listQuery.isFetching

  const table = useTable({
    features,
    columns: columns.map(column => columnHelper.accessor(row => valueAt(row, column.key), {
      id: column.key,
      header: column.title,
      cell: context => renderCell(column, context.row.original),
      enableSorting: paged && column.sortable !== false,
    })),
    data: rows,
    getRowId: row => String(rowKey(row)),
    manualPagination: true,
    manualSorting: true,
    rowCount: total,
    state: { pagination, sorting },
    onPaginationChange: setPagination,
    onSortingChange: setSorting,
  })
  const columnOf = (id: string) => columns.find(column => column.key === id)
  const firstPage = () => setPagination(current => ({ ...current, pageIndex: 0 }))

  // Past the last page (e.g. its only row was deleted): step back once the real page has loaded.
  if (paged && pagination.pageIndex > 0 && data && !listQuery.isPlaceholderData && !rows.length) {
    setPagination({ ...pagination, pageIndex: pagination.pageIndex - 1 })
  }

  const refresh = () => queryClient.invalidateQueries({ queryKey: ['records', endpoint] })
  const remove = useMutation({
    mutationFn: (id: number) => api.delete(`${endpoint}/${id}`),
    onSuccess: refresh,
  })

  const changeFilter = (id: string, value: unknown) => {
    const next: RecordData = { ...values, [id]: value }
    // Filters that depend on this one (e.g. the student of a class, the class of a year) start over, and theirs too.
    const clear = (changed: string) => filters
      .filter(filter => (filter.visibleWhen === changed || filter.resetWith === changed) && next[filter.id] !== undefined)
      .forEach(filter => { next[filter.id] = undefined; clear(filter.id) })
    clear(id)
    if (!filterValues) {
      const kept = Object.fromEntries(Object.entries(next).map(([key, item]) => [key, hasValue(item) ? item : undefined]))
      navigate({ to: '.', search: ((current: RecordData) => ({ ...current, ...kept })) as never, replace: true })
    }
    firstPage()
    onFiltersChange?.(Object.fromEntries(Object.entries(next).filter(([, item]) => item !== undefined)))
  }

  const runAction = async (action: RowAction, row: RecordData) => {
    if (!action.onClick) return
    setBusyAction(true)
    try {
      await action.onClick(row)
    } finally {
      setBusyAction(false)
      refresh()
    }
  }

  const hasActions = !!(viewLink || editLink || copyLink || allowDelete || rowActions.length)
  const actionsFor = (row: RecordData) => (
    <div className="mv-row-actions">
      {viewLink && (
        <ButtonLink {...viewLink(row)} size="small" variant="contained" startIcon={<VisibilityOutlinedIcon />}>
          {t(viewTitle ?? 'View')}
        </ButtonLink>
      )}
      {editLink && (
        <ButtonLink {...editLink(row)} size="small" variant="outlined" startIcon={<EditOutlinedIcon />}>
          {t('Edit')}
        </ButtonLink>
      )}
      {copyLink && (
        <ButtonLink {...copyLink(row)} size="small" variant="outlined" startIcon={<ContentCopyOutlinedIcon />}>
          {t('Copy')}
        </ButtonLink>
      )}
      {rowActions.filter(action => !action.show || action.show(row)).map(action =>
        action.link ? (
          <ButtonLink key={action.title} {...action.link(row)} size="small" variant={action.variant ?? 'contained'}
            color={action.color ?? 'primary'} startIcon={action.icon} disabled={action.disabled?.(row)}>
            {t(action.title)}
          </ButtonLink>
        ) : (
          <Button key={action.title} size="small" variant={action.variant ?? 'contained'} color={action.color ?? 'primary'}
            startIcon={action.icon} disabled={busyAction || action.disabled?.(row)} onClick={() => runAction(action, row)}>
            {t(action.title)}
          </Button>
        ),
      )}
      {allowDelete && (
        <Button size="small" variant="outlined" color="error" startIcon={<DeleteOutlineIcon />} onClick={() => setDeleteId(row.id)}>
          {t('Delete')}
        </Button>
      )}
    </div>
  )

  const pageLabels = { first: t('Go to first page'), last: t('Go to last page'), next: t('Go to next page'), previous: t('Go to previous page') }
  const emptyMessage = <p className="mv-body mv-light mv-empty">{emptyText ?? t('No records')}</p>
  const pager = paged && (
    <TablePagination
      component="div"
      className={['mv-list__footer', layout === 'cards' ? 'mv-eval__pager' : ''].filter(Boolean).join(' ')}
      count={total}
      page={total ? pagination.pageIndex : 0}
      rowsPerPage={pagination.pageSize}
      rowsPerPageOptions={PAGE_SIZES}
      // A new page size starts again from the first page, so the user never lands past the end.
      onRowsPerPageChange={event => table.setPagination({ pageIndex: 0, pageSize: Number(event.target.value) })}
      onPageChange={(_, page) => table.setPageIndex(page)}
      showFirstButton
      showLastButton
      labelRowsPerPage={t('Rows per page')}
      labelDisplayedRows={({ from, to, count }) => t('Rows shown', { from, to, total: count })}
      getItemAriaLabel={type => pageLabels[type]}
    />
  )
  const rowModel = table.getRowModel().rows
  const headers = table.getHeaderGroups()[0]?.headers ?? []

  const tableView = phone ? (
    <div className="mobileTable">
      {rowModel.map(row => (
        <div key={row.id} className="mv-mobile-row">
          <dl>
            {row.getAllCells().map(cell => (
              <div key={cell.id} className="mv-mobile-row__item">
                <dt>{columnOf(cell.column.id)?.title}</dt>
                <dd><table.FlexRender cell={cell} /></dd>
              </div>
            ))}
          </dl>
          {hasActions && actionsFor(row.original)}
        </div>
      ))}
      {empty && emptyMessage}
    </div>
  ) : (
    <div className="mv-list__scroll">
      <Table className="desktopTable" size="small">
        <TableHead>
          <TableRow>
            {headers.map(header => {
              const sorted = header.column.getIsSorted()
              return (
                <TableCell key={header.id} align={columnOf(header.column.id)?.align}>
                  {!header.column.getCanSort() ? <table.FlexRender header={header} /> : (
                    <TableSortLabel
                      active={!!sorted}
                      direction={sorted || 'asc'}
                      // A new column sorts ascending; the sorted one flips.
                      onClick={() => header.column.toggleSorting(sorted === 'asc')}
                    >
                      <table.FlexRender header={header} />
                    </TableSortLabel>
                  )}
                </TableCell>
              )
            })}
            {hasActions && <TableCell align="center">{t('actions')}</TableCell>}
          </TableRow>
        </TableHead>
        <TableBody>
          {rowModel.map(row => (
            <TableRow key={row.id}>
              {row.getAllCells().map(cell => (
                <TableCell key={cell.id} align={columnOf(cell.column.id)?.align}><table.FlexRender cell={cell} /></TableCell>
              ))}
              {hasActions && <TableCell align="right">{actionsFor(row.original)}</TableCell>}
            </TableRow>
          ))}
          {empty && (
            <TableRow>
              <TableCell colSpan={columns.length + (hasActions ? 1 : 0)} align="center" className="mv-light">{emptyText ?? t('No records')}</TableCell>
            </TableRow>
          )}
        </TableBody>
      </Table>
    </div>
  )

  return (
    <div className={['mv-list', className].filter(Boolean).join(' ')}>
      {backLink && <BackLink {...backLink} />}
      {(title || description) && (
        <header className="mv-page__header">
          {title && <h1 className="mv-heading-xl">{title}</h1>}
          {description && <p className="mv-body-s">{description}</p>}
        </header>
      )}
      {createLink && (
        <div className="mv-list__toolbar">
          <ButtonLink {...createLink} variant="contained" startIcon={<AddIcon />}>{t(createTitle ?? 'New')}</ButtonLink>
        </div>
      )}

      {filters.length > 0 && (
        <div className="mv-card mv-card--border mv-card__body mv-mb-4">
          <Grid container spacing={2}>
            {activeFilters.map(field => (
              <Grid key={field.id} size={{ xs: 12, md: field.colSize ?? 4 }}>
                <FieldInput field={{ clearable: true, ...field }} value={values[field.id]} record={values} onChange={value => changeFilter(field.id, value)} />
              </Grid>
            ))}
          </Grid>
        </div>
      )}

      {figures.length > 0 && (
        <div className="mv-stat-row" aria-label={keyFiguresLabel}>
          {figures.map(figure => (
            <div key={figure.label} className="mv-stat">
              <span className="mv-stat__value">{figure.value}</span>
              <span className="mv-stat__label">{figure.label}</span>
            </div>
          ))}
        </div>
      )}

      {children}

      {waiting ? (
        prompt && <p className="mv-body mv-light">{prompt}</p>
      ) : layout === 'cards' ? (
        <div className="mv-cards">
          {listQuery.isFetching && <LinearProgress />}
          {rowModel.map(row => (
            <article key={row.id} className="mv-card mv-card--border mv-mb-4">
              <div className="mv-card__body">
                {renderCard?.(row.original)}
                {hasActions && actionsFor(row.original)}
              </div>
            </article>
          ))}
          {empty && emptyMessage}
          {total > 0 && pager}
        </div>
      ) : (
        <div className={paged ? 'mv-table mv-paged-table' : 'mv-table'}>
          {listQuery.isFetching && <LinearProgress />}
          {tableView}
          {pager}
        </div>
      )}

      <ErrorSummary message={listQuery.error ? `${t('Something went wrong, please try again')} ${apiErrorMessage(listQuery.error) ?? ''}` : remove.error ? apiErrorMessage(remove.error) : ''} />

      <Dialog open={deleteId != null} onClose={() => setDeleteId(null)} maxWidth="xs" fullWidth>
        <DialogTitle>{t('Delete')}</DialogTitle>
        <DialogContent>
          <p className="mv-body">
            <strong>{t('Delete this record?')}</strong> {t('This cannot be undone.')}
          </p>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setDeleteId(null)}>{t('Cancel')}</Button>
          <Button color="error" variant="contained" onClick={() => { if (deleteId != null) remove.mutate(deleteId); setDeleteId(null) }}>{t('Delete')}</Button>
        </DialogActions>
      </Dialog>
    </div>
  )
}
