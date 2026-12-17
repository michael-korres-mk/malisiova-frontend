import { useState } from 'react'
import { useNavigate } from '@tanstack/react-router'
import { useQueryClient } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import ButtonBase from '@mui/material/ButtonBase'
import Menu from '@mui/material/Menu'
import MenuItem from '@mui/material/MenuItem'
import ListItemText from '@mui/material/ListItemText'
import ApartmentOutlined from '@mui/icons-material/ApartmentOutlined'
import ExpandMoreIcon from '@mui/icons-material/ExpandMore'
import CheckIcon from '@mui/icons-material/Check'
import { selectCenter, useSession } from '@/lib/session'
import { toastApiError } from '@/lib/toast'

/**
 * The center a staff member works in (phase R, slice R3; approval item 45). Shown only to people with roles at more
 * than one center; switching reloads their rights and every list, and returns to the home page.
 */
export default function CenterPicker({ home, tone = 'onBrand' }: { home: string, tone?: 'onBrand' | 'onLight' }) {
  const { t } = useTranslation()
  const { centers, activeCenter } = useSession()
  const queryClient = useQueryClient()
  const navigate = useNavigate()
  const [anchor, setAnchor] = useState<HTMLElement | null>(null)
  const [switching, setSwitching] = useState(false)
  if (centers.length < 2) return null

  async function choose(id: number) {
    setAnchor(null)
    if (id === activeCenter?.id) return
    setSwitching(true)
    try {
      await selectCenter(id)
      queryClient.removeQueries()
      await navigate({ to: home })
    } catch (error) {
      toastApiError(error)
    } finally {
      setSwitching(false)
    }
  }

  return (
    <>
      <ButtonBase
        aria-label={`${t('Center')}: ${activeCenter?.title ?? ''}`}
        aria-haspopup="menu"
        disabled={switching}
        onClick={event => setAnchor(event.currentTarget)}
        sx={{ minHeight: 44, px: 1, borderRadius: 999, gap: 0.5, maxWidth: 220,
          color: tone === 'onBrand' ? 'common.white' : 'text.primary',
          '&:hover': { backgroundColor: tone === 'onBrand' ? 'rgba(255,255,255,0.12)' : 'action.hover' } }}
      >
        <ApartmentOutlined fontSize="small" />
        <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{activeCenter?.title}</span>
        <ExpandMoreIcon fontSize="small" />
      </ButtonBase>
      <Menu anchorEl={anchor} open={!!anchor} onClose={() => setAnchor(null)}>
        {centers.map(({ center, roles }) => (
          <MenuItem key={center.id} selected={center.id === activeCenter?.id} onClick={() => void choose(center.id)}>
            <ListItemText primary={center.title} secondary={roles.map(role => role.title).join(', ') || undefined} />
            {center.id === activeCenter?.id && <CheckIcon fontSize="small" sx={{ ml: 2 }} />}
          </MenuItem>
        ))}
      </Menu>
    </>
  )
}
