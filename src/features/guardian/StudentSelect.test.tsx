import { beforeEach, describe, expect, it, vi } from 'vitest'
import { screen, waitFor } from '@testing-library/react'
import api from '@/lib/api'
import { session } from '@/lib/session'
import { successToast } from '@/lib/toast'
import { renderPage } from '@/test/render'
import StudentSelect from './StudentSelect'

vi.mock('@/lib/api', async importOriginal => ({
  ...(await importOriginal<object>()),
  default: { get: vi.fn(), post: vi.fn(), put: vi.fn(), delete: vi.fn() },
}))
vi.mock('@/lib/toast', () => ({ successToast: vi.fn(), errorToast: vi.fn(), toastApiError: vi.fn() }))
vi.mock('@/lib/keycloak', () => ({ default: { authenticated: true }, getAccessToken: vi.fn(), logout: vi.fn() }))

const school = { id: 9, title: 'Κέντρο' }

beforeEach(() => {
  vi.resetAllMocks()
  sessionStorage.clear()
  session.setState({ student: null, profile: { id: 3, userType: 'GUARDIAN', students: [], authorities: [], schools: [school] } })
})

describe('child selection', () => {
  it('adds a child by centre and registration number, then offers them', async () => {
    vi.mocked(api.post).mockResolvedValue({ data: { id: 7, title: 'Μαρία Παπά', firstName: 'Μαρία', lastName: 'Παπά' } })
    vi.mocked(api.get).mockResolvedValue({
      data: { id: 3, userType: 'GUARDIAN', authorities: [], schools: [school], students: [{ id: 7, firstName: 'Μαρία', lastName: 'Παπά' }] },
    })
    const { user } = await renderPage(<StudentSelect />)

    expect(screen.getByText('Δεν έχει συνδεθεί ακόμη κανένα παιδί στον λογαριασμό σας.')).toBeInTheDocument()
    await user.type(screen.getByRole('textbox', { name: /Αριθμός μητρώου/ }), ' A-102 ')
    await user.click(screen.getByRole('button', { name: 'Προσθήκη' }))

    await waitFor(() => expect(api.post).toHaveBeenCalledWith('v1/guardians/claim', { schoolId: 9, registrationNumber: 'A-102' }))
    expect(api.get).toHaveBeenCalledWith('users/profile')
    expect(successToast).toHaveBeenCalledWith('Το παιδί προστέθηκε')
    expect(await screen.findByRole('radio', { name: 'Παπά Μαρία' })).toBeChecked()
  })

  it('shows the API\'s message when no child matches', async () => {
    vi.mocked(api.post).mockRejectedValue({ response: { data: { detail: 'Δεν βρέθηκε μαθητής' } } })
    const { user } = await renderPage(<StudentSelect />)
    await user.type(screen.getByRole('textbox', { name: /Αριθμός μητρώου/ }), 'X')
    await user.click(screen.getByRole('button', { name: 'Προσθήκη' }))
    expect(await screen.findByText('Δεν βρέθηκε μαθητής')).toBeInTheDocument()
  })
})
