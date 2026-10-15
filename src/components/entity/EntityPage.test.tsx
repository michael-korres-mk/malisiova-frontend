import { beforeEach, describe, expect, it, vi } from 'vitest'
import { screen, waitFor, within } from '@testing-library/react'
import { AxiosError, AxiosHeaders, type InternalAxiosRequestConfig } from 'axios'
import api from '@/lib/api'
import { successToast } from '@/lib/toast'
import { renderPage } from '@/test/render'
import EntityPage, { type SubmitAction } from './EntityPage'
import { useEntityEditor, type EntityEditorOptions, type EntityMode } from './useEntityEditor'
import type { FieldConfig, SectionConfig } from './types'

vi.mock('@/lib/api', async importOriginal => ({
  ...(await importOriginal<object>()),
  default: { get: vi.fn(), post: vi.fn(), put: vi.fn(), delete: vi.fn() },
}))
vi.mock('@/lib/toast', () => ({ successToast: vi.fn(), errorToast: vi.fn(), toastApiError: vi.fn() }))

const fields: FieldConfig[] = [
  { id: 'firstName', type: 'text', label: 'Όνομα', required: true },
  { id: 'email', type: 'email', label: 'E-mail', rules: ['email'], required: true },
  { id: 'enabled', type: 'checkbox', optionLabel: 'Ενεργός' },
]

function UserPage({ id, mode, options, sections = [{ title: 'Βασικά Στοιχεία', fields }], submitActions, stay }: {
  id?: string
  mode: EntityMode
  options?: Partial<EntityEditorOptions>
  sections?: SectionConfig[]
  submitActions?: SubmitAction[]
  stay?: boolean
}) {
  const editor = useEntityEditor({ endpoint: 'users', id, initial: { enabled: true }, ...options })
  return (
    <EntityPage title="Χρήστη" listLink={{ to: '/users-list' }} mode={mode} editor={editor} sections={sections}
      submitActions={submitActions} stay={stay} />
  )
}

const problem = (data: unknown) => {
  const config = { headers: new AxiosHeaders() } as InternalAxiosRequestConfig
  return new AxiosError('failed', '400', config, null, { status: 400, statusText: '', headers: {}, config, data })
}

beforeEach(() => vi.resetAllMocks())

describe('EntityPage', () => {
  it('loads a record, saves it with PUT and returns to the list', async () => {
    vi.mocked(api.get).mockResolvedValueOnce({ data: { id: 5, firstName: 'Ελένη', email: 'eleni@malisiova.test', enabled: true } })
    vi.mocked(api.put).mockResolvedValueOnce({ data: { id: 5 } })
    const { user, router } = await renderPage(<UserPage id="5" mode="edit" />, { path: '/users-edit/5' })

    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Επεξεργασία Χρήστη')
    const name = await screen.findByDisplayValue('Ελένη')
    expect(api.get).toHaveBeenCalledWith('users/5', { params: undefined })
    const save = screen.getByRole('button', { name: 'Αποθήκευση' })
    expect(save).toBeDisabled() // nothing changed yet

    await user.clear(name)
    await user.type(name, 'Ελένη Μ.')
    expect(save).toBeEnabled()
    await user.click(save)

    await waitFor(() => expect(router.state.location.pathname).toBe('/users-list'))
    expect(api.put).toHaveBeenCalledWith('users', { id: 5, firstName: 'Ελένη Μ.', email: 'eleni@malisiova.test', enabled: true })
    expect(successToast).toHaveBeenCalledWith('Η Εγγραφή Ολοκληρώθηκε Επιτυχώς')
  })

  it('does not save an invalid form: shows every error once the user tries', async () => {
    const { user } = await renderPage(<UserPage mode="insert" />)
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Εισαγωγή Χρήστη')
    await user.type(screen.getByLabelText(/E-mail/), 'not-an-email')
    // Touched fields show their error straight away; untouched ones wait for the save attempt.
    await user.tab()
    expect(screen.getByText('Παρακαλώ εισάγετε ένα έγκυρο e-mail.')).toBeInTheDocument()
    expect(screen.queryByText('Πρέπει να συμπληρώσετε το πεδίο.')).not.toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Αποθήκευση' }))
    expect(screen.getByText('Πρέπει να συμπληρώσετε το πεδίο.')).toBeInTheDocument()
    expect(screen.getByRole('alert')).toHaveTextContent('Διορθώστε τα επισημασμένα πεδία.')
    expect(api.post).not.toHaveBeenCalled()
  })

  it('creates with POST and shows the API\'s own message when saving fails', async () => {
    vi.mocked(api.post).mockRejectedValueOnce(problem({ detail: 'Invalid', errors: ['Το e-mail χρησιμοποιείται ήδη.'] }))
    const { user, router } = await renderPage(<UserPage mode="insert" />, { path: '/users-edit' })
    await user.type(screen.getByLabelText(/Όνομα/), 'Νίκος')
    await user.type(screen.getByLabelText(/E-mail/), 'nikos@malisiova.test')
    await user.click(screen.getByRole('button', { name: 'Αποθήκευση' }))

    expect(await screen.findByRole('alert')).toHaveTextContent('Το e-mail χρησιμοποιείται ήδη.')
    expect(api.post).toHaveBeenCalledWith('users', { firstName: 'Νίκος', email: 'nikos@malisiova.test', enabled: true })
    expect(router.state.location.pathname).toBe('/users-edit')
  })

  it('is read-only in view mode', async () => {
    vi.mocked(api.get).mockResolvedValueOnce({ data: { id: 5, firstName: 'Ελένη', email: 'eleni@malisiova.test', enabled: true } })
    await renderPage(<UserPage id="5" mode="view" />)
    expect(await screen.findByDisplayValue('Ελένη')).toBeDisabled()
    expect(screen.queryByRole('button', { name: 'Αποθήκευση' })).not.toBeInTheDocument()
    expect(screen.getByRole('checkbox', { name: 'Ενεργός' })).toBeDisabled()
    expect(screen.getByRole('link', { name: 'Επιστροφή' })).toHaveAttribute('href', '/users-list')
  })

  it('offers several ways to save, each shaping the request body', async () => {
    vi.mocked(api.post).mockResolvedValue({ data: { id: 1 } })
    const actions: SubmitAction[] = [
      { title: 'Save as draft', variant: 'outlined', transform: body => ({ ...body, complete: false }), successMessage: 'Draft saved' },
      { title: 'Publish to parents', transform: body => ({ ...body, complete: true }), successMessage: 'Grades published' },
    ]
    const { user } = await renderPage(<UserPage mode="insert" submitActions={actions} />)
    await user.type(screen.getByLabelText(/Όνομα/), 'Τεστ')
    await user.type(screen.getByLabelText(/E-mail/), 'test@malisiova.test')
    await user.click(screen.getByRole('button', { name: 'Δημοσίευση στους γονείς' }))

    await waitFor(() => expect(api.post).toHaveBeenCalledWith('users', expect.objectContaining({ complete: true })))
    expect(successToast).toHaveBeenCalledWith('Οι βαθμοί δημοσιεύτηκαν στους γονείς')
    expect(screen.queryByRole('button', { name: 'Αποθήκευση' })).not.toBeInTheDocument()
  })

  it('stays put when asked: custom load and save paths, toolbar actions and the saved record', async () => {
    vi.mocked(api.get).mockResolvedValueOnce({ data: { entries: [{ name: 'Άννα', present: false }, { name: 'Νίκος', present: false }] } })
    vi.mocked(api.put).mockResolvedValueOnce({ data: { entries: [{ name: 'Άννα', present: true }, { name: 'Νίκος', present: true }], saved: true } })
    const sheet: SectionConfig = {
      title: 'Λίστα',
      fields: [{
        id: 'entries', type: 'grid', rowLabel: 'name',
        columns: [{ id: 'name', type: 'text', readonly: true }, { id: 'present', type: 'checkbox', optionLabel: 'Παρών' }],
      }],
      summary: entity => `Παρόντες: ${(entity.entries ?? []).filter((row: { present: boolean }) => row.present).length}`,
      actions: [{ title: 'Mark all present', onClick: entity => ({ ...entity, entries: entity.entries.map((row: object) => ({ ...row, present: true })) }) }],
    }
    const { user, router } = await renderPage(
      <UserPage mode="edit" stay sections={[sheet]}
        options={{ endpoint: 'attendance', initial: {}, loadPath: 'attendance/sheet', loadParams: { lesson: 3 }, savePath: 'attendance/sheet', saveMethod: 'put', applyResponse: true }} />,
      { path: '/staff/attendance' },
    )

    expect(await screen.findByText('Παρόντες: 0')).toBeInTheDocument()
    expect(api.get).toHaveBeenCalledWith('attendance/sheet', { params: { lesson: 3 } })
    await user.click(screen.getByRole('button', { name: 'Όλοι παρόντες' }))
    expect(screen.getByText('Παρόντες: 2')).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Αποθήκευση' }))
    await waitFor(() => expect(api.put).toHaveBeenCalledWith('attendance/sheet', expect.objectContaining({ entries: expect.any(Array) })))
    expect(router.state.location.pathname).toBe('/staff/attendance')
    // The form now shows the record as saved, and is clean again.
    await waitFor(() => expect(screen.getByRole('button', { name: 'Αποθήκευση' })).toBeDisabled())
    expect(within(screen.getByRole('list')).getAllByRole('checkbox', { checked: true })).toHaveLength(2)
  })

  it('reports a record that cannot be loaded', async () => {
    vi.mocked(api.get).mockRejectedValueOnce(problem({ detail: 'Η εγγραφή δεν βρέθηκε.' }))
    await renderPage(<UserPage id="99" mode="edit" />)
    expect(await screen.findByRole('alert')).toHaveTextContent('Η εγγραφή δεν βρέθηκε.')
  })
})
