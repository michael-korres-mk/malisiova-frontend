import { beforeEach, describe, expect, it, vi } from 'vitest'
import { screen, waitFor, within } from '@testing-library/react'
import api from '@/lib/api'
import { session } from '@/lib/session'
import { renderPage } from '@/test/render'
import FreeTimes from './FreeTimes'

vi.mock('@/lib/api', async importOriginal => ({
  ...(await importOriginal<object>()),
  default: { get: vi.fn(), post: vi.fn(), put: vi.fn(), delete: vi.fn() },
}))

const room = { id: 7, title: 'Αίθουσα 3', enabled: true }
const time = (date: string, startTime: string, endTime: string, firstHour: number | null = null, lastHour = firstHour) =>
  ({ date, startTime, endTime, room, softCodes: [], hourSetId: firstHour && 2, firstHour, lastHour })

beforeEach(() => {
  vi.resetAllMocks()
  session.setState({ profile: { id: 1, userType: 'STAFF', students: [], school: { id: 9, title: 'Κέντρο' },
    authorities: [{ authority: 'program_view' }] } } as never)
  vi.mocked(api.get).mockResolvedValue({ data: [time('2026-12-21', '18:50', '20:30', 5, 6), time('2026-12-26', '10:00', '11:30')] })
})

describe('free times', () => {
  it('names the numbered hours a time takes, and searches by hours or free time on request', async () => {
    const onPick = vi.fn()
    const { user } = await renderPage(<FreeTimes lesson={{ groupId: 6, lessonId: 3 }} near="2099-12-21" onPick={onPick} />, { path: '/admin/program' })
    await user.click(screen.getByRole('button', { name: 'Βρείτε ελεύθερες ώρες' }))
    const times = screen.getByRole('region', { name: 'Ελεύθερες ώρες' })
    const hours = await within(times).findByRole('button', { name: 'Δευτέρα 21/12/2026, 5η–6η (18:50–20:30), Αίθουσα 3' })
    expect(hours).toHaveTextContent('5η–6η (18:50–20:30) · Αίθουσα 3')
    expect(within(times).getByRole('button', { name: 'Σάββατο 26/12/2026, 10:00–11:30, Αίθουσα 3' })).toBeInTheDocument()
    expect(api.get).toHaveBeenCalledWith('v1/program/suggestions', { params: expect.not.objectContaining({ mode: expect.anything() }) })

    await user.click(within(times).getByRole('button', { name: 'Ελεύθερη ώρα' }))
    await waitFor(() => expect(api.get).toHaveBeenLastCalledWith('v1/program/suggestions', { params: expect.objectContaining({ mode: 'FREE' }) }))
    await user.click(await within(times).findByRole('button', { name: /5η–6η/ }))
    expect(onPick).toHaveBeenCalledWith(expect.objectContaining({ firstHour: 5, lastHour: 6 }))

    await user.click(within(times).getByRole('button', { name: 'Με ώρες' }))
    await waitFor(() => expect(api.get).toHaveBeenLastCalledWith('v1/program/suggestions', { params: expect.objectContaining({ mode: 'HOURS' }) }))
    // Pressing the choice again drops it, and the center's default applies.
    await user.click(within(times).getByRole('button', { name: 'Με ώρες' }))
    await waitFor(() => expect(api.get).toHaveBeenLastCalledWith('v1/program/suggestions',
      { params: expect.not.objectContaining({ mode: expect.anything() }) }))
  })

  it('offers no choice of search when no time has numbered hours', async () => {
    vi.mocked(api.get).mockResolvedValue({ data: [time('2026-12-26', '10:00', '11:30')] })
    const { user } = await renderPage(<FreeTimes lesson={{ groupId: 6, lessonId: 3 }} near="2099-12-21" onPick={vi.fn()} />, { path: '/admin/program' })
    await user.click(screen.getByRole('button', { name: 'Βρείτε ελεύθερες ώρες' }))
    const times = screen.getByRole('region', { name: 'Ελεύθερες ώρες' })
    expect(await within(times).findByRole('button', { name: 'Σάββατο 26/12/2026, 10:00–11:30, Αίθουσα 3' })).toBeInTheDocument()
    expect(within(times).queryByRole('button', { name: 'Με ώρες' })).not.toBeInTheDocument()
    expect(within(times).queryByRole('group', { name: 'Τρόπος αναζήτησης' })).not.toBeInTheDocument()
  })
})
