import LinearProgress from '@mui/material/LinearProgress'
import { activity } from '@/lib/api'
import { useStore } from 'zustand'

/** Thin bar at the very top while API calls are in flight (amber: visible on the green bar and on white). */
export default function ActivityBar() {
  const pending = useStore(activity, state => state.pending)
  if (!pending) return null
  return (
    <LinearProgress
      aria-hidden="true"
      sx={{ position: 'fixed', top: 0, left: 0, right: 0, height: 5, zIndex: 2000, backgroundColor: 'transparent',
        '& .MuiLinearProgress-bar': { backgroundColor: '#e8a317' } }}
    />
  )
}
