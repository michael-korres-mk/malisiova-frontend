import useMediaQuery from '@mui/material/useMediaQuery'
import { navFor } from '@/lib/navigation'
import { useSession } from '@/lib/session'

/** From this width the menu is a fixed sidebar; below it, the green bar with a slide-in drawer (phones, mobile app). */
export const WIDE_LAYOUT_QUERY = '(min-width:1024px)'

export const useWideLayout = () => useMediaQuery(WIDE_LAYOUT_QUERY, { noSsr: true })

/** The signed-in user's menu (SEC-NAV-001: only the entries their rights allow) and where Home is. */
export function useNav() {
  const { isStaff, isGuardian, hasAuthority } = useSession()
  const items = navFor({ isStaff, isGuardian, hasAuthority })
  return { items, home: items[0]?.to ?? '/' }
}
