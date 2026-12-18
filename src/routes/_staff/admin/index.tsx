import { createFileRoute } from '@tanstack/react-router'
import { StaffDashboard } from '@/features/dashboard/Dashboard'
import OfficeHome from '@/features/office/OfficeHome'
import { useSession } from '@/lib/session'
import { holdsAny } from '@/lib/access'
import { RIGHTS } from '@/lib/rights'

/** The office home for holders of the notes right (Secretariat, Principal, Admin); everyone else keeps the section cards. */
function Home() {
  const { hasAuthority } = useSession()
  return holdsAny(RIGHTS.notes, hasAuthority) ? <OfficeHome /> : <StaffDashboard />
}

export const Route = createFileRoute('/_staff/admin/')({
  staticData: { home: true },
  component: Home,
})
