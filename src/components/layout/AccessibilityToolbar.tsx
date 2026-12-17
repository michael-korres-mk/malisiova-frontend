import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import Fab from '@mui/material/Fab'
import Menu from '@mui/material/Menu'
import MenuItem from '@mui/material/MenuItem'
import ListItemIcon from '@mui/material/ListItemIcon'
import Tooltip from '@mui/material/Tooltip'
import AccessibilityNewIcon from '@mui/icons-material/AccessibilityNew'
import CheckIcon from '@mui/icons-material/Check'
import { tKey } from '@/lib/i18n'

/**
 * Display aids a visitor can switch on and off: inverted colors, highlighted links, grayscale and larger text
 * (labels are translation keys). Each one adds a class to <html>; the choice is kept per browser.
 */
const OPTIONS = [
  { key: 'invert', css: 'mv-a11y-invert', label: tKey('Invert colors') },
  { key: 'links', css: 'mv-a11y-links', label: tKey('Highlight links') },
  { key: 'grayscale', css: 'mv-a11y-grayscale', label: tKey('Grayscale view') },
  { key: 'large', css: 'mv-a11y-large', label: tKey('Larger text') },
] as const

type Key = (typeof OPTIONS)[number]['key']

function readSaved(): Key[] {
  try {
    return JSON.parse(localStorage.getItem('a11y') ?? '[]')
  } catch {
    return []
  }
}

export default function AccessibilityToolbar() {
  const { t } = useTranslation()
  const [anchor, setAnchor] = useState<HTMLElement | null>(null)
  const [active, setActive] = useState<Key[]>(readSaved)

  useEffect(() => {
    OPTIONS.forEach(option => document.documentElement.classList.toggle(option.css, active.includes(option.key)))
    try {
      localStorage.setItem('a11y', JSON.stringify(active))
    } catch {
      // Not remembered; still applied for this visit.
    }
  }, [active])

  const toggle = (key: Key) => setActive(current => (current.includes(key) ? current.filter(k => k !== key) : [...current, key]))

  return (
    <>
      <Tooltip title={t('Accessibility')}>
        <Fab
          color="primary"
          aria-label={t('Accessibility')}
          aria-haspopup="menu"
          onClick={event => setAnchor(event.currentTarget)}
          // Beside the sidebar on wide screens (--mv-fab-left), so it never covers the menu or the year and role.
          sx={{ position: 'fixed', left: 'var(--mv-fab-left, 24px)', bottom: 24, zIndex: 1200 }}
        >
          <AccessibilityNewIcon />
        </Fab>
      </Tooltip>
      <Menu anchorEl={anchor} open={!!anchor} onClose={() => setAnchor(null)}>
        {OPTIONS.map(option => (
          <MenuItem key={option.key} onClick={() => toggle(option.key)} selected={active.includes(option.key)}
            role="menuitemcheckbox" aria-checked={active.includes(option.key)}>
            <ListItemIcon>{active.includes(option.key) && <CheckIcon fontSize="small" />}</ListItemIcon>
            {t(option.label)}
          </MenuItem>
        ))}
      </Menu>
    </>
  )
}
