import type { ReactNode } from 'react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { act, renderHook, waitFor } from '@testing-library/react'
import { QueryClientProvider } from '@tanstack/react-query'
import api from '@/lib/api'
import { testQueryClient } from '@/test/render'
import { modeOf, searchId, useEntityEditor, validateEntitySearch, type EntityEditorOptions } from './useEntityEditor'

vi.mock('@/lib/api', async importOriginal => ({
  ...(await importOriginal<object>()),
  default: { get: vi.fn(), post: vi.fn(), put: vi.fn() },
}))

const editorFor = (options: EntityEditorOptions) => {
  const client = testQueryClient()
  const wrapper = ({ children }: { children: ReactNode }) => <QueryClientProvider client={client}>{children}</QueryClientProvider>
  return renderHook(() => useEntityEditor(options), { wrapper })
}

beforeEach(() => vi.resetAllMocks())

describe('search parameters', () => {
  it('read the edit-screen flags and ids', () => {
    expect(validateEntitySearch({ view: 'true', insert: 1, duplicate: 'no' })).toEqual({ view: true, insert: true, duplicate: undefined })
    expect(searchId('5')).toBe(5)
    expect(searchId('x')).toBeUndefined()
    expect(searchId(0)).toBeUndefined()
  })

  it('choose the mode', () => {
    expect(modeOf('3', { view: true })).toBe('view')
    expect(modeOf('3', {})).toBe('edit')
    expect(modeOf('3', { duplicate: true })).toBe('insert')
    expect(modeOf(undefined, {})).toBe('insert')
  })
})

describe('useEntityEditor', () => {
  it('loads a record through the edit transformation and tracks changes', async () => {
    vi.mocked(api.get).mockResolvedValueOnce({ data: { id: 3, title: 'Α' } })
    const { result } = editorFor({ endpoint: 'events', id: '3', editTransformation: entity => ({ ...entity, extra: true }) })
    expect(result.current.opening).toBe(true)
    await waitFor(() => expect(result.current.entity).toEqual({ id: 3, title: 'Α', extra: true }))
    expect(result.current.dirty).toBe(false)
    act(() => result.current.setField('title', 'Β'))
    expect(result.current.dirty).toBe(true)
  })

  it('duplicates a record as a new, unsaved one', async () => {
    vi.mocked(api.get).mockResolvedValueOnce({ data: { id: 3, title: 'Α' } })
    vi.mocked(api.post).mockResolvedValueOnce({ data: { id: 4 } })
    const { result } = editorFor({ endpoint: 'events', id: '3', duplicate: true })
    await waitFor(() => expect(result.current.entity).toEqual({ title: 'Α' }))
    expect(result.current.dirty).toBe(true)
    await act(() => result.current.save())
    expect(api.post).toHaveBeenCalledWith('events', { title: 'Α' })
  })

  it('uses a custom load and transforms the body per save', async () => {
    const load = vi.fn(() => Promise.resolve({ id: 9, rows: [] }))
    vi.mocked(api.put).mockResolvedValueOnce({ data: { id: 9 } })
    const { result } = editorFor({ endpoint: 'assessments', load, loadKey: [5], dataTransformation: entity => ({ ...entity, mapped: true }) })
    await waitFor(() => expect(result.current.entity.id).toBe(9))
    await act(() => result.current.save(body => ({ ...body, complete: true })))
    expect(api.put).toHaveBeenCalledWith('assessments', { id: 9, rows: [], mapped: true, complete: true })
  })
})
