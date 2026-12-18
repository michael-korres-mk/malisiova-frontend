import { beforeEach, describe, expect, it, vi } from 'vitest'
import { screen, waitFor, within } from '@testing-library/react'
import api from '@/lib/api'
import { session } from '@/lib/session'
import { successToast } from '@/lib/toast'
import { renderPage } from '@/test/render'
import { answerGets } from '@/test/mockApi'
import { group } from '@/test/fixtures'
import { MaterialEdit } from './TaughtMaterials'
import MaterialLists from './MaterialLists'

vi.mock('@/lib/api', async importOriginal => ({
  ...(await importOriginal<object>()),
  default: { get: vi.fn(), post: vi.fn(), put: vi.fn(), delete: vi.fn() },
}))
vi.mock('@/lib/toast', () => ({ successToast: vi.fn(), errorToast: vi.fn(), toastApiError: vi.fn() }))

const ref = (id: number, title: string) => ({ id, title, enabled: true })
const item = (id: number, title: string, extra: object = {}) =>
  ({ id, parentId: null, title, position: id, hidden: false, used: false, children: [], ...extra })
const list = {
  lesson: ref(3, 'Μαθηματικά'), gradeLevel: ref(2, 'Α Γυμνασίου'), editable: true,
  items: [item(1, 'Βιβλίο', { used: true, children: [item(2, 'Κεφάλαιο 1', { parentId: 1 }), item(4, 'Κεφάλαιο 2', { parentId: 1, hidden: true })] })],
}
const lesson = {
  sessionId: 40, date: '2026-12-15', startTime: '16:00', endTime: '16:45', firstHour: 2, lastHour: 2, group: ref(5, 'Α1'), gradeLevel: ref(2, 'Α Γυμνασίου'),
  lesson: ref(3, 'Μαθηματικά'), teacher: ref(1, 'Καθηγητής'), items: [], notes: null, files: [], recordedBy: null,
}

beforeEach(() => {
  vi.resetAllMocks()
  session.setState({ profile: { id: 1, userType: 'STAFF', students: [], authorities: [], school: { id: 9, title: 'Κέντρο' } } })
  answerGets({
    'v1/groups': [group(5, 'Α1', [[3, 'Μαθηματικά']])],
    'v1/materials/lessons/40': lesson,
    'v1/materials/lists': list,
  })
})

describe('taught material', () => {
  it('records the items of the material list taught in a lesson', async () => {
    vi.mocked(api.put).mockImplementation(() => Promise.resolve({ data: { ...lesson, items: [{ id: 2, path: 'Βιβλίο › Κεφάλαιο 1' }] } }))
    const { user } = await renderPage(<MaterialEdit area="admin" id="40" search={{}} />)

    await screen.findByText('Μαθηματικά · Α1 · 15/12/2026 2η (16:00–16:45)')
    expect(api.get).toHaveBeenCalledWith('v1/materials/lists', { params: { lessonId: 3, gradeLevelId: 2 } })
    await user.click(screen.getByRole('combobox', { name: /Ύλη που διδάχθηκε/ }))
    // Hidden items are not offered; the place of each item is shown.
    expect(screen.queryByRole('option', { name: 'Βιβλίο › Κεφάλαιο 2' })).not.toBeInTheDocument()
    await user.click(await screen.findByRole('option', { name: 'Βιβλίο › Κεφάλαιο 1' }))
    await user.keyboard('{Escape}')

    await user.click(screen.getByRole('button', { name: 'Αποθήκευση' }))
    await waitFor(() => expect(api.put).toHaveBeenCalledWith('v1/materials/lessons/40', { itemIds: [2], notes: null, fileIds: [] }))
  })
})

describe('material lists', () => {
  it('shows the list as a tree and adds an item under another', async () => {
    vi.mocked(api.post).mockResolvedValue({ data: item(5, 'Κεφάλαιο 3', { parentId: 1 }) })
    const { user } = await renderPage(<MaterialLists />, { path: '/admin/material-lists?gradeLevelId=2&lessonId=3' })

    const book = (await screen.findByText('Βιβλίο')).closest('li') as HTMLElement
    expect(within(book).getByText('Κεφάλαιο 1')).toBeInTheDocument()
    expect(within(book).getByText('Κρυφό')).toBeInTheDocument()
    // A taught item is hidden, never deleted.
    expect(within(book).getAllByRole('button', { name: 'Διαγραφή' })[0]).toBeDisabled()

    await user.click(within(book).getAllByRole('button', { name: 'Προσθήκη από κάτω' })[0])
    await user.type(screen.getByRole('textbox', { name: 'Τίτλος' }), 'Κεφάλαιο 3')
    await user.click(screen.getByRole('button', { name: 'Αποθήκευση' }))
    await waitFor(() => expect(api.post).toHaveBeenCalledWith('v1/materials/lists/items',
      { lessonId: 3, gradeLevelId: 2, parentId: 1, title: 'Κεφάλαιο 3' }))
    expect(successToast).not.toHaveBeenCalled()
  })
})
