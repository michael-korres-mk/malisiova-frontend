import { useState, type ReactNode } from 'react'
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import Button from '@mui/material/Button'
import Table from '@mui/material/Table'
import TableBody from '@mui/material/TableBody'
import TableCell from '@mui/material/TableCell'
import TableHead from '@mui/material/TableHead'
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
import VisibilityOutlinedIcon from '@mui/icons-material/VisibilityOutlined'
import EditOutlinedIcon from '@mui/icons-material/EditOutlined'
import DeleteOutlineIcon from '@mui/icons-material/DeleteOutline'
import api, { apiErrorMessage, type Page } from '@/lib/api'
import { theme } from '@/lib/theme'
import BackLink from '@/components/common/BackLink'
import { ButtonLink } from '@/components/common/ButtonLink'
import ErrorSummary from '@/components/common/ErrorSummary'
import ListPager from './ListPager'
import FormField from './FormField'
import { renderCell } from './formatters'
import { remember, rememberedValue } from './listMemory'
import type { ColumnConfig, Entity, FieldConfig, KeyFigure, LinkTarget, RowAction } from './types'

export interface EntityListProps {
  /** API resource, e.g. "announcements": rows are deleted at `${endpoint}/${id}`; saving it refreshes the list. */
  endpoint: string
  /** Where the rows come from (default: `${endpoint}/search` when paged, else `endpoint`), possibly built from the filters. */
  path?: string | ((filters: Entity) => string)
  /** Server-paged Spring page (default), or one response holding every row. */
  paged?: boolean
  /** Non-paged: picks the rows out of the response (default: the response is the array of rows). */
  select?: (data: Entity) => Entity[]
  /** Key figures shown above the rows, taken from the whole response (e.g. averages, totals). */
  keyFigures?: (data: Entity) => KeyFigure[]
  keyFiguresLabel?: string
  title?: string
  /** Text under the title. */
  description?: string
  columns?: ColumnConfig[]
  /** A table (default) or one card per row, drawn by renderCard. */
  layout?: 'table' | 'cards'
  renderCard?: (row: Entity) => ReactNode
  rowKey?: (row: Entity) => string | number
  /** Fixed query parameters (e.g. { school: 1 } or { student: 5 }). */
  query?: Record<string, unknown>
  /**
   * Filter fields shown above the rows; their values are sent as query parameters. Nothing is loaded while a
   * required filter is empty (`prompt` is shown instead).
   */
  filters?: FieldConfig[]
  /** Controlled filter values (for filters whose options depend on another filter). */
  filterValues?: Entity
  onFiltersChange?: (values: Entity) => void
  /** Filters are remembered for the visit under this key (default: endpoint and query). */
  stateKey?: string
  prompt?: string
  /** "New record" button target and title. */
  createLink?: LinkTarget
  createTitle?: string
  backLink?: LinkTarget
  /** Row actions: view / edit links, delete, and any extra action. */
  viewLink?: (row: Entity) => LinkTarget
  viewTitle?: string
  editLink?: (row: Entity) => LinkTarget
  allowDelete?: boolean
  rowActions?: RowAction[]
  defaultSort?: { key: string; order: 'asc' | 'desc' }
  resultsPerPage?: number
  emptyText?: string
  className?: string
  /** Extra content between the filters and the rows. */
  children?: ReactNode
}

const hasValue = (value: unknown) => value != null && value !== '' && !(Array.isArray(value) && !value.length)

/** Generic list of an API resource (paged table, or every row of one response), rendered from metadata. */
export default function EntityList({
  endpoint, path, paged = true, select, keyFigures, keyFiguresLabel, title, description, columns = [], layout = 'table',
  renderCard, rowKey = row => row.id ?? JSON.stringify(row), query = {}, filters = [], filterValues, onFiltersChange,
  stateKey, prompt, createLink, createTitle, backLink, viewLink, viewTitle, editLink, allowDelete, rowActions = [],
  defaultSort = { key: 'id', order: 'desc' }, resultsPerPage = 10, emptyText, className, children,
}: EntityListProps) {
  const { t } = useTranslation()
  const queryClient = useQueryClient()
  const phone = useMediaQuery(theme.breakpoints.down('sm'))
  const memoryKey = stateKey ?? `${endpoint}|${JSON.stringify(query)}`
  const [page, setPage] = useState(1)
  const [perPage, setPerPage] = useState(resultsPerPage)
  const [sort, setSort] = useState(defaultSort)
  const [ownFilters, setOwnFilters] = useState<Entity>(() => rememberedValue<Entity>(memoryKey) ?? {})
  const [deleteId, setDeleteId] = useState<number | null>(null)
  const [busyAction, setBusyAction] = useState(false)
  const values = filterValues ?? ownFilters

  const activeFilters = filters.filter(field => !field.hidden && (!field.dependency || hasValue(values[field.dependency])))
  const waiting = activeFilters.some(field => field.required && !hasValue(values[field.id]))
    || filters.some(field => field.required && field.dependency && !hasValue(values[field.dependency]))
  const params = {
    ...query,
    ...Object.fromEntries(Object.entries(values).filter(([, value]) => hasValue(value))),
    ...(paged ? { page: page - 1, size: perPage, sort: `${sort.key},${sort.order}` } : {}),
  }
  const source = typeof path === 'function' ? path(values) : path ?? (paged ? `${endpoint}/search` : endpoint)
  const listQuery = useQuery({
    queryKey: ['entities', endpoint, source, params],
    queryFn: async () => (await api.get<unknown>(source, { params })).data,
    enabled: !waiting,
    placeholderData: keepPreviousData,
  })
  const data = waiting ? undefined : listQuery.data
  const rows: Entity[] = !data ? [] : paged ? (data as Page<Entity>).content ?? []
    : select ? select(data as Entity) : Array.isArray(data) ? data : []
  const total = paged ? (data as Page<Entity> | undefined)?.totalElements ?? 0 : rows.length
  const figures = data && keyFigures ? keyFigures(data as Entity) : []
  const empty = !waiting && !rows.length && !listQuery.isFetching

  // Past the last page (e.g. its only row was deleted): step back once the real page has loaded.
  if (paged && page > 1 && data && !listQuery.isPlaceholderData && !rows.length) {
    setPage(page - 1)
  }

  const refresh = () => queryClient.invalidateQueries({ queryKey: ['entities', endpoint] })
  const remove = useMutation({
    mutationFn: (id: number) => api.delete(`${endpoint}/${id}`),
    onSuccess: refresh,
  })

  const changeFilter = (id: string, value: unknown) => {
    const next: Entity = { ...values, [id]: value }
    // Filters that depend on this one (e.g. department on class) start over.
    filters.filter(filter => filter.dependency === id).forEach(filter => delete next[filter.id])
    remember(memoryKey, next)
    if (!filterValues) setOwnFilters(next)
    setPage(1)
    onFiltersChange?.(next)
  }

  const runAction = async (action: RowAction, row: Entity) => {
    if (!action.onClick) return
    setBusyAction(true)
    try {
      await action.onClick(row)
    } finally {
      setBusyAction(false)
      refresh()
    }
  }

  const hasActions = !!(viewLink || editLink || allowDelete || rowActions.length)
  const actionsFor = (row: Entity) => (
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

  const emptyMessage = <p className="mv-body mv-light mv-empty">{emptyText ?? t('No records')}</p>
  const pager = paged && (
    <ListPager className={layout === 'cards' ? 'mv-eval__pager' : undefined} page={page} perPage={perPage} total={total}
      onPageChange={setPage} onPerPageChange={setPerPage} />
  )

  const table = phone ? (
    <div className="mobileTable">
      {rows.map(row => (
        <div key={rowKey(row)} className="mv-mobile-row">
          <dl>
            {columns.map(column => (
              <div key={column.key} className="mv-mobile-row__item">
                <dt>{column.title}</dt>
                <dd>{renderCell(column, row)}</dd>
              </div>
            ))}
          </dl>
          {hasActions && actionsFor(row)}
        </div>
      ))}
      {empty && emptyMessage}
    </div>
  ) : (
    <div className="mv-list__scroll">
      <Table className="desktopTable" size="small">
        <TableHead>
          <TableRow>
            {columns.map(column => (
              <TableCell key={column.key} align={column.align}>
                {!paged || column.sortable === false ? column.title : (
                  <TableSortLabel
                    active={sort.key === column.key}
                    direction={sort.key === column.key ? sort.order : 'asc'}
                    onClick={() => setSort(current => ({ key: column.key, order: current.key === column.key && current.order === 'asc' ? 'desc' : 'asc' }))}
                  >
                    {column.title}
                  </TableSortLabel>
                )}
              </TableCell>
            ))}
            {hasActions && <TableCell align="center">{t('actions')}</TableCell>}
          </TableRow>
        </TableHead>
        <TableBody>
          {rows.map(row => (
            <TableRow key={rowKey(row)}>
              {columns.map(column => <TableCell key={column.key} align={column.align}>{renderCell(column, row)}</TableCell>)}
              {hasActions && <TableCell align="right">{actionsFor(row)}</TableCell>}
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
          <ButtonLink {...createLink} variant="contained" startIcon={<AddIcon />}>{t(createTitle ?? 'New Record')}</ButtonLink>
        </div>
      )}

      {filters.length > 0 && (
        <div className="mv-card mv-card--border mv-card__body mv-mb-4">
          <Grid container spacing={2}>
            {activeFilters.map(field => (
              <Grid key={field.id} size={{ xs: 12, md: field.colSize ?? 4 }}>
                <FormField field={{ clearable: true, ...field }} entity={values} onChange={changeFilter} />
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
          {rows.map(row => (
            <article key={rowKey(row)} className="mv-card mv-card--border mv-mb-4">
              <div className="mv-card__body">
                {renderCard?.(row)}
                {hasActions && actionsFor(row)}
              </div>
            </article>
          ))}
          {empty && emptyMessage}
          {total > 0 && pager}
        </div>
      ) : (
        <div className={paged ? 'mv-table mv-paged-table' : 'mv-table'}>
          {listQuery.isFetching && <LinearProgress />}
          {table}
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
