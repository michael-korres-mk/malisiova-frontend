import { beforeEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, screen, waitFor, within } from '@testing-library/react'
import api from '@/lib/api'
import { session } from '@/lib/session'
import { renderPage } from '@/test/render'
import Header, { PageHeader } from './Header'
import Sidebar from './Sidebar'

vi.mock('@/lib/api', async importOriginal => ({ ...(await importOriginal<object>()), default: { get: vi.fn() } }))

beforeEach(() => {
  vi.resetAllMocks()
  session.setState({ profile: { id: 1, userType: 'STAFF', students: [], authorities: [], school: { id: 9, title: 'Κέντρο' } } })
})

describe('header', () => {
  it('shows the current school year as the API sets it', async () => {
    vi.mocked(api.get).mockResolvedValue({ data: { id: 2, title: '2026-2027', current: true } })
    await renderPage(<Header />)
    expect(await screen.findByText('2026-2027')).toBeInTheDocument()
    expect(api.get).toHaveBeenCalledWith('v1/school-years/current')
  })

  it('shows no year while none is current', async () => {
    vi.mocked(api.get).mockRejectedValue({ response: { status: 404 } })
    const { container } = await renderPage(<Header />)
    await waitFor(() => expect(api.get).toHaveBeenCalled())
    expect(container.querySelector('.mv-appbar__year')).toBeNull()
  })

  it('offers organization only to staff with a structure right', async () => {
    vi.mocked(api.get).mockResolvedValue({ data: null })
    session.setState({ profile: { id: 1, userType: 'STAFF', students: [], authorities: [{ authority: 'structure_view' }] } })
    const { user } = await renderPage(<Header />)
    await user.click(screen.getByRole('button', { name: 'Άνοιγμα μενού' }))
    expect(await screen.findByRole('link', { name: 'Οργάνωση' })).toHaveAttribute('href', '/admin/organization')
  })
})

const rights = (...names: string[]) => names.map(authority => ({ authority }))

describe('drawer (narrow screens) @SEC-NAV-001', () => {
  it('offers a teacher only the sections the teacher holds a right for, under School', async () => {
    vi.mocked(api.get).mockResolvedValue({ data: null })
    session.setState({ profile: { id: 1, userType: 'STAFF', students: [], authorities: rights('attendance_view', 'assessments_view') } })
    const { user } = await renderPage(<Header />)
    await user.click(screen.getByRole('button', { name: 'Άνοιγμα μενού' }))
    const menu = await screen.findByRole('navigation', { name: 'Κύριο μενού' })
    expect(within(menu).getAllByRole('link').map(link => link.textContent)).toEqual(['Αρχική', 'Παρουσίες', 'Βαθμολογίες'])
    expect(within(menu).getByRole('group', { name: 'Σχολείο' })).toBeInTheDocument()
    expect(within(menu).queryByRole('group', { name: 'Γραφείο' })).toBeNull()
    expect(screen.getByRole('searchbox', { name: 'Αναζήτηση παντού' })).toBeInTheDocument()
  })

  it('keeps Change student for guardians', async () => {
    vi.mocked(api.get).mockResolvedValue({ data: null })
    session.setState({ profile: { id: 2, userType: 'GUARDIAN', students: [], authorities: rights('announcements_view') } })
    const { user } = await renderPage(<Header />)
    await user.click(screen.getByRole('button', { name: 'Άνοιγμα μενού' }))
    const menu = await screen.findByRole('navigation', { name: 'Κύριο μενού' })
    expect(within(menu).getAllByRole('link').map(link => link.getAttribute('href')))
      .toEqual(['/guardian', '/guardian/announcements-list', '/student-select'])
  })
})

describe('sidebar (wide screens) @SEC-NAV-001', () => {
  beforeEach(() => {
    vi.mocked(api.get).mockResolvedValue({ data: { id: 2, title: '2026-2027', current: true } })
    session.setState({
      profile: { id: 1, userType: 'STAFF', students: [], authorities: rights('attendance_view', 'announcements_view'), roles: [{ id: 3, title: 'Καθηγητής' }] },
      me: null,
    })
  })

  it('shows the logo, the menu in sections with the current page marked, the school year and the role', async () => {
    await renderPage(<Sidebar />, { path: '/staff/attendance' })
    expect(screen.getByRole('img', { name: 'Malisiova' })).toBeInTheDocument()
    const menu = screen.getByRole('navigation', { name: 'Κύριο μενού' })
    expect(within(menu).getAllByRole('link').map(link => link.textContent)).toEqual(['Αρχική', 'Παρουσίες', 'Ανακοινώσεις Ειδοποιήσεις'])
    expect(within(menu).getByRole('link', { name: 'Παρουσίες' })).toHaveAttribute('aria-current', 'page')
    expect(await screen.findByText('2026-2027')).toBeInTheDocument()
    expect(screen.getByText('Καθηγητής')).toBeInTheDocument()
  })

  it('focuses the search with Ctrl K and says search is coming', async () => {
    const { user } = await renderPage(<Sidebar />)
    const search = screen.getByRole('searchbox', { name: 'Αναζήτηση παντού' })
    expect(search).not.toHaveFocus()
    fireEvent.keyDown(window, { key: 'k', ctrlKey: true })
    expect(search).toHaveFocus()
    expect(screen.queryByText('Η αναζήτηση έρχεται σύντομα')).toBeNull()
    await user.type(search, 'Παπαδόπουλος')
    expect(screen.getByText('Η αναζήτηση έρχεται σύντομα')).toBeInTheDocument()
  })

  it('page header offers the language, and the account menu without it', async () => {
    const { user } = await renderPage(<PageHeader />)
    expect(screen.getByRole('button', { name: 'Ελληνικά' })).toHaveAttribute('aria-pressed', 'true')
    await user.click(screen.getByRole('button', { name: 'Μενού λογαριασμού' }))
    expect(await screen.findByRole('button', { name: 'Αποσύνδεση' })).toBeInTheDocument()
    expect(screen.getAllByRole('button', { name: 'Ελληνικά', hidden: true })).toHaveLength(1)
  })
})
