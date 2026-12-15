import { beforeEach, describe, expect, it, vi } from 'vitest'
import { screen, waitFor } from '@testing-library/react'
import api from '@/lib/api'
import { session } from '@/lib/session'
import { renderPage } from '@/test/render'
import Header from './Header'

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

  it('offers organisation only to staff with a structure right', async () => {
    vi.mocked(api.get).mockResolvedValue({ data: null })
    session.setState({ profile: { id: 1, userType: 'STAFF', students: [], authorities: [{ authority: 'structure_view' }] } })
    const { user } = await renderPage(<Header />)
    await user.click(screen.getByRole('button', { name: 'Άνοιγμα μενού' }))
    expect(await screen.findByRole('link', { name: 'Οργάνωση' })).toHaveAttribute('href', '/admin/organization')
  })
})
