import { useState } from 'react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import api from '@/lib/api'
import { errorToast } from '@/lib/toast'
import FieldInput from './FieldInput'
import type { FieldConfig, RecordData } from './types'

vi.mock('@/lib/api', async importOriginal => ({ ...(await importOriginal<object>()), default: { get: vi.fn(), post: vi.fn() } }))
vi.mock('@/lib/toast', () => ({ successToast: vi.fn(), errorToast: vi.fn(), toastApiError: vi.fn() }))

const pdf = (name = 'diagonisma.pdf', content = '%PDF-1.4 test') => new File([content], name, { type: 'application/pdf' })
const single: FieldConfig = { id: 'document', type: 'file', label: 'PDF διαγωνίσματος', testId: 'test-pdf-input' }
const multiple: FieldConfig = { id: 'files', type: 'file', multiple: true, maxBytes: 30 * 1024 * 1024, testId: 'material-pdf-input' }

function Harness({ field, initial = {}, onChange = () => undefined }: { field: FieldConfig; initial?: RecordData; onChange?: (value: unknown) => void }) {
  const [record, setRecord] = useState<RecordData>(initial)
  return (
    <FieldInput field={field} value={record[field.id]} record={record} onChange={value => {
      setRecord(current => ({ ...current, [field.id]: value }))
      onChange(value)
    }} />
  )
}

beforeEach(() => {
  vi.mocked(api.post).mockReset()
  vi.mocked(errorToast).mockReset()
})

describe('file field', () => {
  it('uploads a chosen PDF straight away and shows it', async () => {
    vi.mocked(api.post).mockResolvedValueOnce({ data: { id: 31, title: 'diagonisma.pdf' } })
    const onChange = vi.fn()
    render(<Harness field={single} onChange={onChange} />)
    expect(screen.getByText('Μόνο αρχεία PDF, έως 10 MB')).toBeInTheDocument()

    fireEvent.change(screen.getByTestId('test-pdf-input'), { target: { files: [pdf()] } })
    expect(await screen.findByRole('button', { name: 'diagonisma.pdf' })).toBeInTheDocument()
    expect(onChange).toHaveBeenLastCalledWith({ id: 31, title: 'diagonisma.pdf' })
    const [path, body] = vi.mocked(api.post).mock.calls[0]
    expect(path).toBe('files/upload')
    expect((body as FormData).get('type')).toBe('pdf')
  })

  it('refuses other files and files over the limit, before uploading', () => {
    render(<Harness field={{ ...single, maxBytes: 4 }} />)
    fireEvent.change(screen.getByTestId('test-pdf-input'), { target: { files: [new File(['x'], 'photo.png', { type: 'image/png' })] } })
    fireEvent.change(screen.getByTestId('test-pdf-input'), { target: { files: [pdf('big.pdf', '%PDF-1.4 too big')] } })
    expect(errorToast).toHaveBeenCalledTimes(2)
    expect(api.post).not.toHaveBeenCalled()
  })

  it('replaces or removes a single file', async () => {
    const onChange = vi.fn()
    render(<Harness field={single} initial={{ document: { id: 1, title: 'old.pdf' } }} onChange={onChange} />)
    expect(screen.queryByRole('button', { name: 'Επιλογή PDF' })).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Αντικατάσταση PDF' })).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Αφαίρεση PDF' }))
    expect(onChange).toHaveBeenLastCalledWith(null)
    expect(screen.getByRole('button', { name: 'Επιλογή PDF' })).toBeInTheDocument()
  })

  it('grows and shrinks a list of files', async () => {
    vi.mocked(api.post).mockResolvedValueOnce({ data: { id: 3, title: 'askiseis.pdf' } })
    const onChange = vi.fn()
    render(<Harness field={multiple} initial={{ files: [{ id: 2, title: 'theoria.pdf' }] }} onChange={onChange} />)
    expect(screen.getByText('Μόνο αρχεία PDF, έως 30 MB')).toBeInTheDocument()

    fireEvent.change(screen.getByTestId('material-pdf-input'), { target: { files: [pdf('askiseis.pdf')] } })
    await waitFor(() => expect(onChange).toHaveBeenLastCalledWith([{ id: 2, title: 'theoria.pdf' }, { id: 3, title: 'askiseis.pdf' }]))

    await userEvent.click(screen.getByRole('button', { name: 'Διαγραφή theoria.pdf' }))
    expect(onChange).toHaveBeenLastCalledWith([{ id: 3, title: 'askiseis.pdf' }])
  })

  it('read-only: one "Open PDF" action that opens the file in a new tab', async () => {
    const tab = { location: { href: '' }, close: vi.fn() }
    vi.spyOn(window, 'open').mockReturnValue(tab as unknown as Window)
    URL.createObjectURL = vi.fn(() => 'blob:pdf')
    URL.revokeObjectURL = vi.fn()
    vi.mocked(api.get).mockResolvedValueOnce({ data: new Blob(['%PDF']) })

    render(<Harness field={{ ...single, disabled: true }} initial={{ document: { id: 8, title: 'paper.pdf' } }} />)
    expect(screen.queryByTestId('test-pdf-input')).not.toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Άνοιγμα PDF' }))
    await waitFor(() => expect(tab.location.href).toBe('blob:pdf'))
    expect(api.get).toHaveBeenCalledWith('files/8', { responseType: 'blob' })
  })

  it('read-only lists keep each file name as the way to open it, and show nothing without files', () => {
    const { rerender } = render(<Harness field={{ ...multiple, disabled: true }} initial={{ files: [{ id: 2, title: 'theoria.pdf' }] }} />)
    const list = screen.getByRole('list')
    expect(within(list).getByRole('button', { name: 'theoria.pdf' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /Διαγραφή/ })).not.toBeInTheDocument()
    rerender(<Harness field={{ ...multiple, id: 'other', disabled: true }} />)
    expect(screen.queryByRole('list')).not.toBeInTheDocument()
  })
})
