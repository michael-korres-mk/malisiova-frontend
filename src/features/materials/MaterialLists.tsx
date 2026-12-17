import { useState } from 'react'
import { useNavigate, useSearch } from '@tanstack/react-router'
import { useQueryClient } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import Button from '@mui/material/Button'
import Chip from '@mui/material/Chip'
import Dialog from '@mui/material/Dialog'
import DialogActions from '@mui/material/DialogActions'
import DialogContent from '@mui/material/DialogContent'
import DialogTitle from '@mui/material/DialogTitle'
import IconButton from '@mui/material/IconButton'
import MenuItem from '@mui/material/MenuItem'
import TextField from '@mui/material/TextField'
import Tooltip from '@mui/material/Tooltip'
import AddIcon from '@mui/icons-material/Add'
import ArrowDownwardIcon from '@mui/icons-material/ArrowDownward'
import ArrowUpwardIcon from '@mui/icons-material/ArrowUpward'
import DeleteOutlineIcon from '@mui/icons-material/DeleteOutline'
import EditOutlinedIcon from '@mui/icons-material/EditOutlined'
import VisibilityOffOutlinedIcon from '@mui/icons-material/VisibilityOffOutlined'
import VisibilityOutlinedIcon from '@mui/icons-material/VisibilityOutlined'
import api from '@/lib/api'
import { successToast, toastApiError } from '@/lib/toast'
import { useGroups } from '@/features/organization/queries'
import { gradeLevelsOf } from '@/features/organization/groupOptions'
import { materialListSearchSchema } from './search'
import { useGradeLevelLessons, useMaterialList, type MaterialItemView } from './lists'

/** Adding an item (under a parent, or at the top) or renaming one. */
type Editing = { mode: 'add'; parentId: number | null } | { mode: 'rename'; item: MaterialItemView }

/**
 * A lesson's material list for a grade level in the active center (CUR-SYL-001): books, chapters and sections in
 * order. Its teachers and the secretariat edit it; an item already taught is hidden instead of deleted.
 */
export default function MaterialLists() {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const { gradeLevelId, lessonId } = materialListSearchSchema.parse(useSearch({ strict: false }))
  const gradeLevels = gradeLevelsOf(useGroups().data)
  const lessons = useGradeLevelLessons(gradeLevelId)
  const list = useMaterialList(lessonId, gradeLevelId)
  const [editing, setEditing] = useState<Editing | null>(null)
  const [title, setTitle] = useState('')
  const editable = !!list.data?.editable

  const choose = (values: { gradeLevelId?: number; lessonId?: number }) =>
    navigate({ to: '/admin/material-lists', search: values, replace: true })
  const refresh = () => queryClient.invalidateQueries({ queryKey: ['material-list', lessonId, gradeLevelId] })
  const run = async (action: () => Promise<unknown>, done?: string) => {
    try {
      await action()
      if (done) successToast(done)
      await refresh()
    } catch (error) {
      toastApiError(error)
    }
  }

  const save = () => run(async () => {
    if (!editing) return
    if (editing.mode === 'add') {
      await api.post('v1/materials/lists/items', { lessonId, gradeLevelId, parentId: editing.parentId, title })
    } else {
      await api.put(`v1/materials/lists/items/${editing.item.id}`, { title })
    }
    setEditing(null)
  })
  /** Swaps an item with its neighbor among its siblings. */
  const move = (siblings: MaterialItemView[], index: number, by: -1 | 1) => run(async () => {
    const item = siblings[index]
    const other = siblings[index + by]
    await api.put(`v1/materials/lists/items/${item.id}`, { position: other.position })
    await api.put(`v1/materials/lists/items/${other.id}`, { position: item.position })
  })

  const open = (next: Editing) => {
    setTitle(next.mode === 'rename' ? next.item.title : '')
    setEditing(next)
  }

  const renderItems = (items: MaterialItemView[], depth: number) => (
    <ul className="mv-material-list" style={{ paddingInlineStart: depth ? 24 : 0, listStyle: 'none', margin: 0 }}>
      {items.map((item, index) => (
        <li key={item.id}>
          <div className="mv-material-list__row" style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '4px 0' }}>
            <span className={item.hidden ? 'mv-body-s' : undefined} style={{ flex: 1, opacity: item.hidden ? 0.6 : 1 }}>
              {item.title}
            </span>
            {item.used && <Chip size="small" label={t('Taught')} />}
            {item.hidden && <Chip size="small" variant="outlined" label={t('Hidden')} />}
            {editable && (
              <>
                <Tooltip title={t('Move up')}><span>
                  <IconButton size="small" disabled={index === 0} onClick={() => move(items, index, -1)} aria-label={t('Move up')}>
                    <ArrowUpwardIcon fontSize="small" />
                  </IconButton>
                </span></Tooltip>
                <Tooltip title={t('Move down')}><span>
                  <IconButton size="small" disabled={index === items.length - 1} onClick={() => move(items, index, 1)}
                    aria-label={t('Move down')}>
                    <ArrowDownwardIcon fontSize="small" />
                  </IconButton>
                </span></Tooltip>
                <Tooltip title={t('Add under it')}>
                  <IconButton size="small" onClick={() => open({ mode: 'add', parentId: item.id })} aria-label={t('Add under it')}>
                    <AddIcon fontSize="small" />
                  </IconButton>
                </Tooltip>
                <Tooltip title={t('Rename')}>
                  <IconButton size="small" onClick={() => open({ mode: 'rename', item })} aria-label={t('Rename')}>
                    <EditOutlinedIcon fontSize="small" />
                  </IconButton>
                </Tooltip>
                <Tooltip title={item.hidden ? t('Show') : t('Hide')}>
                  <IconButton size="small" aria-label={item.hidden ? t('Show') : t('Hide')}
                    onClick={() => run(() => api.put(`v1/materials/lists/items/${item.id}`, { hidden: !item.hidden }))}>
                    {item.hidden ? <VisibilityOutlinedIcon fontSize="small" /> : <VisibilityOffOutlinedIcon fontSize="small" />}
                  </IconButton>
                </Tooltip>
                <Tooltip title={item.used ? t('Taught items are hidden, not deleted') : t('Delete')}><span>
                  <IconButton size="small" disabled={item.used || item.children.length > 0} aria-label={t('Delete')}
                    onClick={() => run(() => api.delete(`v1/materials/lists/items/${item.id}`), t('Deleted'))}>
                    <DeleteOutlineIcon fontSize="small" />
                  </IconButton>
                </span></Tooltip>
              </>
            )}
          </div>
          {item.children.length > 0 && renderItems(item.children, depth + 1)}
        </li>
      ))}
    </ul>
  )

  return (
    <section className="mv-page">
      <header className="mv-page__header">
        <h1 className="mv-heading-l">{t('Material lists')}</h1>
        <p className="mv-body-s">{t('Material lists help')}</p>
      </header>
      <div style={{ display: 'flex', gap: 16, flexWrap: 'wrap', marginBottom: 24 }}>
        <TextField select label={t('Grade level')} value={gradeLevelId ?? ''} sx={{ minWidth: 220 }}
          onChange={event => choose({ gradeLevelId: Number(event.target.value) })}>
          {gradeLevels.map(option => <MenuItem key={String(option.id)} value={Number(option.id)}>{option.title}</MenuItem>)}
        </TextField>
        <TextField select label={t('Lesson')} value={lessonId ?? ''} sx={{ minWidth: 220 }} disabled={!gradeLevelId}
          onChange={event => choose({ gradeLevelId, lessonId: Number(event.target.value) })}>
          {lessons.map(option => <MenuItem key={String(option.id)} value={Number(option.id)}>{option.title}</MenuItem>)}
        </TextField>
      </div>

      {!lessonId || !gradeLevelId
        ? <p className="mv-body-s">{t('Select grade level and lesson')}</p>
        : list.isLoading
          ? <p className="mv-body-s">{t('Loading…')}</p>
          : list.error
            ? <p className="mv-body-s">{t('The list could not be loaded')}</p>
            : (
              <>
                {list.data?.items.length ? renderItems(list.data.items, 0) : <p className="mv-body-s">{t('The material list is empty')}</p>}
                {editable && (
                  <Button startIcon={<AddIcon />} sx={{ mt: 2 }} onClick={() => open({ mode: 'add', parentId: null })}>
                    {t('Add a book or unit')}
                  </Button>
                )}
              </>
            )}

      <Dialog open={!!editing} onClose={() => setEditing(null)} fullWidth maxWidth="sm">
        <DialogTitle>{editing?.mode === 'rename' ? t('Rename') : t('New item')}</DialogTitle>
        <DialogContent>
          <TextField autoFocus fullWidth margin="dense" label={t('Title')} value={title} inputProps={{ maxLength: 300 }}
            onChange={event => setTitle(event.target.value)}
            onKeyDown={event => { if (event.key === 'Enter' && title.trim()) void save() }} />
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setEditing(null)}>{t('Cancel')}</Button>
          <Button variant="contained" disabled={!title.trim()} onClick={() => void save()}>{t('Save')}</Button>
        </DialogActions>
      </Dialog>
    </section>
  )
}
