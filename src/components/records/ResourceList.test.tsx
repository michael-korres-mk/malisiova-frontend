import { beforeEach, describe, expect, it, vi } from 'vitest'
import { screen, waitFor, within } from '@testing-library/react'
import api from '@/lib/api'
import { renderPage } from '@/test/render'
import ResourceList from './ResourceList'
import type { ColumnConfig, RecordData } from './types'

vi.mock('@/lib/api', async importOriginal => ({
  ...(await importOriginal<object>()),
  default: { get: vi.fn(), post: vi.fn(), put: vi.fn(), delete: vi.fn() },
}))

const columns: ColumnConfig[] = [
  { key: 'title', title: 'Θέμα' },
  { key: 'publishDate', title: 'Ημερομηνία', format: 'date' },
  { key: 'department.title', title: 'Τμήμα', sortable: false },
]
const announcement = (id: number): RecordData => ({ id, title: `Ανακοίνωση ${id}`, publishDate: '2026-10-0' + (id % 9 + 1), department: { title: 'Α1' } })
const page = (ids: number[], totalElements = ids.length) => ({ data: { content: ids.map(announcement), totalElements, totalPages: 1, number: 0, size: 10 } })
const lastParams = () => vi.mocked(api.get).mock.lastCall?.[1]?.params

beforeEach(() => vi.resetAllMocks())

describe('paged table', () => {
  it('shows a page of rows with formatted cells and the paging footer', async () => {
    vi.mocked(api.get).mockResolvedValue(page([1, 2], 12))
    await renderPage(<ResourceList endpoint="announcements" title="Ανακοινώσεις" columns={columns} query={{ school: 3 }} />)

    expect(await screen.findByText('Ανακοίνωση 1')).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Ανακοινώσεις' })).toBeInTheDocument()
    expect(screen.getByText('03/10/2026')).toBeInTheDocument()
    expect(api.get).toHaveBeenCalledWith('announcements/search', { params: { school: 3, page: 0, size: 10, sort: 'id,desc' } })
    expect(screen.getByText('Εμφανίζονται 1–10 από 12')).toBeInTheDocument()
    expect(document.querySelector('.mv-table.mv-paged-table .desktopTable')).not.toBeNull()
  })

  it('pages and sorts on the server', async () => {
    vi.mocked(api.get).mockResolvedValue(page([1, 2], 12))
    const { user } = await renderPage(<ResourceList endpoint="announcements" columns={columns} />)
    await screen.findByText('Ανακοίνωση 1')

    await user.click(screen.getByRole('button', { name: 'Επόμενη σελίδα' }))
    await waitFor(() => expect(lastParams()).toMatchObject({ page: 1 }))

    await user.click(screen.getByRole('button', { name: 'Θέμα' }))
    await waitFor(() => expect(lastParams()).toMatchObject({ sort: 'title,asc' }))
    // Columns marked unsortable have no sort control.
    expect(screen.queryByRole('button', { name: 'Τμήμα' })).not.toBeInTheDocument()
  })

  it('steps back a page when the current one turns out empty', async () => {
    vi.mocked(api.get).mockImplementation((_path, config) =>
      Promise.resolve((config?.params as { page?: number } | undefined)?.page === 1 ? page([], 10) : page([1], 11)))
    const { user } = await renderPage(<ResourceList endpoint="announcements" columns={columns} />)
    await screen.findByText('Ανακοίνωση 1')
    await user.click(screen.getByRole('button', { name: 'Επόμενη σελίδα' }))
    await waitFor(() => expect(lastParams()).toMatchObject({ page: 0 }))
  })

  it('offers create, view and edit links and runs row actions', async () => {
    vi.mocked(api.get).mockResolvedValue(page([4]))
    const acknowledge = vi.fn(() => Promise.resolve())
    const { user } = await renderPage(
      <ResourceList endpoint="announcements" columns={columns}
        createLink={{ to: '/admin/announcements-edit/{-$id}', search: { mode: 'new' } }}
        viewLink={row => ({ to: '/admin/announcements-edit/{-$id}', params: { id: String(row.id) }, search: { mode: 'view' } })}
        editLink={row => ({ to: '/admin/announcements-edit/{-$id}', params: { id: String(row.id) } })}
        rowActions={[
          { title: 'Acknowledged', onClick: acknowledge, disabled: row => !!row.acknowledgement },
          { title: 'Responses', link: row => ({ to: '/admin/announcements-responses/$id', params: { id: String(row.id) } }) },
          { title: 'Hidden', show: () => false, onClick: acknowledge },
        ]}
      />,
    )
    const row = (await screen.findByText('Ανακοίνωση 4')).closest('tr')!
    expect(screen.getByRole('link', { name: 'Νέα εγγραφή' })).toHaveAttribute('href', '/admin/announcements-edit?mode=new')
    expect(within(row).getByRole('link', { name: 'Προβολή' })).toHaveAttribute('href', '/admin/announcements-edit/4?mode=view')
    expect(within(row).getByRole('link', { name: 'Επεξεργασία' })).toHaveAttribute('href', '/admin/announcements-edit/4')
    expect(within(row).getByRole('link', { name: 'Απαντήσεις γονέων' })).toHaveAttribute('href', '/admin/announcements-responses/4')
    expect(within(row).queryByRole('button', { name: 'Hidden' })).not.toBeInTheDocument()

    const callsBefore = vi.mocked(api.get).mock.calls.length
    await user.click(within(row).getByRole('button', { name: 'Έλαβα γνώση' }))
    expect(acknowledge).toHaveBeenCalledWith(expect.objectContaining({ id: 4 }))
    // The list reloads after an action.
    await waitFor(() => expect(vi.mocked(api.get).mock.calls.length).toBeGreaterThan(callsBefore))
  })

  it('deletes a row after confirmation', async () => {
    vi.mocked(api.get).mockResolvedValue(page([4]))
    vi.mocked(api.delete).mockResolvedValue({ data: null })
    const { user } = await renderPage(<ResourceList endpoint="users" columns={columns} allowDelete />)
    await screen.findByText('Ανακοίνωση 4')

    await user.click(screen.getByRole('button', { name: 'Διαγραφή' }))
    const dialog = screen.getByRole('dialog')
    expect(dialog).toHaveTextContent('Να διαγραφεί η εγγραφή;')
    await user.click(within(dialog).getByRole('button', { name: 'Διαγραφή' }))
    await waitFor(() => expect(api.delete).toHaveBeenCalledWith('users/4'))
  })

  it('says when there is nothing to show', async () => {
    vi.mocked(api.get).mockResolvedValue(page([]))
    await renderPage(<ResourceList endpoint="announcements" columns={columns} emptyText="Δεν υπάρχουν ανακοινώσεις" />)
    expect(await screen.findByText('Δεν υπάρχουν ανακοινώσεις')).toBeInTheDocument()
  })
})

describe('filters', () => {
  const departments = [{ id: 1, title: 'Α1' }, { id: 2, title: 'Α2' }]

  it('wait for required filters, then send them as query parameters', async () => {
    vi.mocked(api.get).mockResolvedValue(page([1]))
    const { user } = await renderPage(
      <ResourceList endpoint="assessments" columns={columns} prompt="Επιλέξτε τμήμα."
        filters={[{ id: 'department', type: 'select', label: 'Τμήμα', options: departments, required: true }]} />,
    )
    expect(screen.getByText('Επιλέξτε τμήμα.')).toBeInTheDocument()
    expect(api.get).not.toHaveBeenCalled()

    await user.click(screen.getByRole('combobox', { name: /Τμήμα/ }))
    await user.click(screen.getByRole('option', { name: 'Α2' }))
    await waitFor(() => expect(lastParams()).toMatchObject({ department: 2, page: 0 }))
    expect(await screen.findByText('Ανακοίνωση 1')).toBeInTheDocument()
  })

  it('keep the filters in the URL (a reload or a shared link shows the same rows) and build the path from them', async () => {
    vi.mocked(api.get).mockResolvedValue({ data: [{ studentId: 1, studentName: 'Άννα' }] })
    const list = (
      <ResourceList endpoint="attendance" paged={false} path={filters => `attendance/department/${filters.department}/summary`}
        rowKey={row => row.studentId} columns={[{ key: 'studentName', title: 'Μαθητής' }]}
        filters={[{ id: 'department', type: 'select', label: 'Τμήμα', options: departments, required: true }]} />
    )
    const first = await renderPage(list, { path: '/staff/attendance' })
    await first.user.click(screen.getByRole('combobox', { name: /Τμήμα/ }))
    await first.user.click(screen.getByRole('option', { name: 'Α1' }))
    expect(await screen.findByText('Άννα')).toBeInTheDocument()
    expect(api.get).toHaveBeenLastCalledWith('attendance/department/1/summary', { params: { department: 1 } })
    expect(first.router.state.location.href).toBe('/staff/attendance?department=1')
    first.unmount()

    await renderPage(list, { path: '/staff/attendance?department=1' })
    expect(await screen.findByText('Άννα')).toBeInTheDocument()
    expect(screen.getByRole('combobox', { name: /Τμήμα/ })).toHaveTextContent('Α1')
  })

  it('clear filters that depend on a changed one', async () => {
    vi.mocked(api.get).mockResolvedValue(page([1]))
    const onFiltersChange = vi.fn()
    const { user } = await renderPage(
      <ResourceList endpoint="evaluations" columns={columns} onFiltersChange={onFiltersChange}
        filters={[
          { id: 'department', type: 'select', label: 'Τμήμα', options: departments },
          { id: 'student', type: 'select', label: 'Μαθητής', options: [{ id: 7, title: 'Άννα' }], visibleWhen: 'department' },
        ]} />,
    )
    expect(screen.queryByRole('combobox', { name: 'Μαθητής' })).not.toBeInTheDocument()
    await user.click(screen.getByRole('combobox', { name: 'Τμήμα' }))
    await user.click(screen.getByRole('option', { name: 'Α1' }))
    await user.click(screen.getByRole('combobox', { name: 'Μαθητής' }))
    await user.click(screen.getByRole('option', { name: 'Άννα' }))
    expect(onFiltersChange).toHaveBeenLastCalledWith({ department: 1, student: 7 })

    await user.click(screen.getByRole('combobox', { name: 'Τμήμα' }))
    await user.click(screen.getByRole('option', { name: 'Α2' }))
    expect(onFiltersChange).toHaveBeenLastCalledWith({ department: 2 })
  })
})

describe('non-paged sources', () => {
  it('pick the rows out of the response and show key figures from it', async () => {
    vi.mocked(api.get).mockResolvedValue({
      data: {
        grades: [{ assessmentId: 1, lesson: 'Μαθηματικά', grade: '17.5' }, { assessmentId: 2, lesson: 'Φυσική', grade: '9' }],
        averages: [{ lesson: 'Μαθηματικά', average: '17.5' }],
      },
    })
    await renderPage(
      <ResourceList endpoint="assessments" path="assessments/student/7/grades" paged={false} select={data => data.grades}
        keyFigures={data => data.averages.map((average: RecordData) => ({ value: average.average, label: average.lesson }))}
        keyFiguresLabel="Μέσος όρος" rowKey={row => row.assessmentId}
        columns={[{ key: 'lesson', title: 'Μάθημα' }, { key: 'grade', title: 'Βαθμός' }]} />,
    )
    expect(await screen.findByText('Φυσική')).toBeInTheDocument()
    expect(api.get).toHaveBeenCalledWith('assessments/student/7/grades', { params: {} })
    const figures = screen.getByLabelText('Μέσος όρος')
    expect(within(figures).getByText('17.5')).toHaveClass('mv-stat__value')
    expect(document.querySelectorAll('tbody tr')).toHaveLength(2)
    // One response, no paging and no server sorting.
    expect(document.querySelector('.mv-list__footer')).toBeNull()
    expect(screen.queryByRole('button', { name: 'Μάθημα' })).not.toBeInTheDocument()
  })

  it('render cards when asked, with the row actions in each card', async () => {
    vi.mocked(api.get).mockResolvedValue({ data: [{ id: 1, content: 'Πολύ καλή πρόοδος' }, { id: 2, content: 'Χρειάζεται εξάσκηση' }] })
    await renderPage(
      <ResourceList endpoint="evaluations" query={{ student: 7 }} paged={false} layout="cards"
        renderCard={row => <p>{row.content}</p>} allowDelete />,
    )
    const card = (await screen.findByText('Πολύ καλή πρόοδος')).closest('article')!
    expect(card).toHaveClass('mv-card')
    expect(within(card).getByRole('button', { name: 'Διαγραφή' })).toBeInTheDocument()
    expect(screen.getAllByRole('article')).toHaveLength(2)
  })
})

