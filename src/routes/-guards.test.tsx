import { beforeEach, describe, expect, it, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import { QueryClientProvider } from '@tanstack/react-query'
import { createMemoryHistory, createRouter, RouterProvider } from '@tanstack/react-router'
import api from '@/lib/api'
import { session } from '@/lib/session'
import { GUARDIAN_NAV, ORGANIZATION_NAV, STAFF_NAV } from '@/lib/navigation'
import { testQueryClient } from '@/test/render'
import { routeTree } from '@/routeTree.gen'

vi.mock('@/lib/api', async importOriginal => ({ ...(await importOriginal<object>()), default: { get: vi.fn() } }))

function appRouter(path: string) {
  const queryClient = testQueryClient()
  const router = createRouter({ routeTree, context: { queryClient }, history: createMemoryHistory({ initialEntries: [path] }) })
  return { router, queryClient }
}

async function open(path: string) {
  const { router, queryClient } = appRouter(path)
  await router.load()
  render(<QueryClientProvider client={queryClient}><RouterProvider router={router} /></QueryClientProvider>)
  return router
}

const staff = (...rights: string[]) => session.setState({
  profile: { id: 1, userType: 'STAFF', students: [], authorities: rights.map(authority => ({ authority })) }, me: null, student: null,
})

beforeEach(() => {
  vi.resetAllMocks()
  vi.mocked(api.get).mockResolvedValue({ data: { content: [], totalElements: 0, number: 0, size: 20 } })
})

describe('every page asks for the rights its menu entry needs @SEC-NAV-001', () => {
  const { router } = appRouter('/')
  type AnyPage = { options: { staticData?: { rights?: readonly string[] }, component?: unknown } }
  const pages = router.routesByPath as unknown as Record<string, AnyPage>
  const rightsOf = (path: string) => pages[path]?.options.staticData?.rights

  it.each([...STAFF_NAV, ...GUARDIAN_NAV, ...ORGANIZATION_NAV].filter(item => item.authorities).map(item => [item.to, item.authorities]))(
    '%s', (path, rights) => expect(rightsOf(path as string)).toEqual(rights),
  )

  it('leaves no staff or parent page open without a right, apart from Home and the old addresses that redirect', () => {
    const open = Object.entries(pages)
      .filter(([path, route]) => /^\/(admin|staff|users|guardian|office)/.test(path) && route.options.component && !route.options.staticData?.rights)
      .map(([path]) => path)
    expect(open.sort()).toEqual(['/admin', '/guardian'])
  })
})

describe('page guard @SEC-NAV-001', () => {
  it('shows "not allowed" to a teacher who types the users address, keeping the address', async () => {
    staff('attendance_view')
    const router = await open('/users-list')
    expect(await screen.findByRole('heading', { name: 'Δεν επιτρέπεται η πρόσβαση' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Επιστροφή στην αρχική' })).toHaveAttribute('href', '/admin')
    expect(router.state.location.pathname).toBe('/users-list')
    expect(api.get).not.toHaveBeenCalledWith('users/search', expect.anything())
  })

  it('opens the page for a user with the right', async () => {
    staff('users_view')
    await open('/users-list')
    expect(await screen.findByRole('heading', { name: 'Χρήστες' })).toBeInTheDocument()
    expect(screen.queryByRole('heading', { name: 'Δεν επιτρέπεται η πρόσβαση' })).toBeNull()
  })

  it('guards parent pages too', async () => {
    session.setState({
      profile: { id: 2, userType: 'GUARDIAN', students: [], authorities: [{ authority: 'announcements_view' }] }, me: null,
      student: { id: 5, firstName: 'Μαρία', lastName: 'Δ' },
    })
    await open('/guardian/grades')
    expect(await screen.findByRole('heading', { name: 'Δεν επιτρέπεται η πρόσβαση' })).toBeInTheDocument()
  })
})
