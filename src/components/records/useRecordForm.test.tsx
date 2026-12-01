import type { ReactNode } from 'react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { act, renderHook, waitFor } from '@testing-library/react'
import { QueryClientProvider } from '@tanstack/react-query'
import api from '@/lib/api'
import { testQueryClient } from '@/test/render'
import { idParam, validateRecordSearch } from './searchParams'
import { modeOf, useRecordForm, type RecordFormOptions } from './useRecordForm'

vi.mock('@/lib/api', async importOriginal => ({
  ...(await importOriginal<object>()),
  default: { get: vi.fn(), post: vi.fn(), put: vi.fn() },
}))

const editorFor = (options: RecordFormOptions) => {
  const client = testQueryClient()
  const wrapper = ({ children }: { children: ReactNode }) => <QueryClientProvider client={client}>{children}</QueryClientProvider>
  return renderHook(() => useRecordForm(options), { wrapper })
}

beforeEach(() => vi.resetAllMocks())

describe('search parameters', () => {
  it('read the mode and ids, dropping what does not fit', () => {
    expect(validateRecordSearch({ mode: 'view' })).toEqual({ mode: 'view' })
    expect(validateRecordSearch({ mode: 'copy' })).toEqual({ mode: 'copy' })
    expect(validateRecordSearch({ mode: 'other' })).toEqual({ mode: undefined })
    expect(idParam.parse('5')).toBe(5)
    expect(idParam.parse('x')).toBeUndefined()
    expect(idParam.parse(0)).toBeUndefined()
  })

  it('choose the mode', () => {
    expect(modeOf('3', { mode: 'view' })).toBe('view')
    expect(modeOf('3', {})).toBe('edit')
    expect(modeOf('3', { mode: 'copy' })).toBe('new')
    expect(modeOf(undefined, {})).toBe('new')
    expect(modeOf(undefined, { mode: 'new' })).toBe('new')
  })
})

describe('useRecordForm', () => {
  it('loads a record through toForm into the form and tracks changes', async () => {
    vi.mocked(api.get).mockResolvedValueOnce({ data: { id: 3, title: 'Α' } })
    const { result } = editorFor({ endpoint: 'events', id: '3', toForm: record => ({ ...record, extra: true }) })
    expect(result.current.opening).toBe(true)
    await waitFor(() => expect(result.current.record).toEqual({ id: 3, title: 'Α', extra: true }))
    expect(result.current.opening).toBe(false)
    expect(result.current.dirty).toBe(false)
    act(() => result.current.form.setValue('title', 'Β', { shouldDirty: true }))
    expect(result.current.dirty).toBe(true)
  })

  it('copies a record as a new, unsaved one', async () => {
    vi.mocked(api.get).mockResolvedValueOnce({ data: { id: 3, title: 'Α' } })
    vi.mocked(api.post).mockResolvedValueOnce({ data: { id: 4 } })
    const { result } = editorFor({ endpoint: 'events', id: '3', copy: true })
    await waitFor(() => expect(result.current.record).toEqual({ title: 'Α' }))
    expect(result.current.dirty).toBe(true)
    await act(() => result.current.save())
    expect(api.post).toHaveBeenCalledWith('events', { title: 'Α' })
  })

  it('uses a custom load and transforms the body per save', async () => {
    const load = vi.fn(() => Promise.resolve({ id: 9, rows: [] }))
    vi.mocked(api.put).mockResolvedValueOnce({ data: { id: 9 } })
    const { result } = editorFor({ endpoint: 'assessments', load, loadKey: [5], toRequest: record => ({ ...record, mapped: true }) })
    await waitFor(() => expect(result.current.record.id).toBe(9))
    await act(() => result.current.save(body => ({ ...body, complete: true })))
    expect(api.put).toHaveBeenCalledWith('assessments', { id: 9, rows: [], mapped: true, complete: true })
  })
})
