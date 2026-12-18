import { useQuery } from '@tanstack/react-query'
import api from '@/lib/api'
import type { components } from '@/api/v1'

export type CalendarView = components['schemas']['CalendarView']
export type CalendarItem = components['schemas']['CalendarItem']
export type CalendarBackground = components['schemas']['CalendarBackground']
export type PublicationView = components['schemas']['PublicationView']
export type SlotView = components['schemas']['SlotView']
export type SlotRequest = components['schemas']['SlotRequest']
export type ViolationView = components['schemas']['ViolationView']
export type RoomView = components['schemas']['RoomView']
export type HourSetView = components['schemas']['HourSetView']
export type HourTimingView = components['schemas']['HourTimingView']
export type HourTimingRequest = components['schemas']['HourTimingRequest']
export type LessonHourView = components['schemas']['LessonHourView']
export type HourTimingImpactView = components['schemas']['HourTimingImpactView']
export type HourTimingResult = components['schemas']['HourTimingResult']
export type Perspective = 'CENTER' | 'GROUP' | 'TEACHER' | 'ROOM' | 'MINE' | 'STUDENT'

/** Everything the calendar shows is cached under this key, so saving a lesson or publishing refreshes it all. */
export const PROGRAM_KEY = 'program'

/** A week of the program as the neutral calendar (staff: the center, draft or published; others: their own). */
export function useCalendar(from: string, to: string, perspective: Perspective, id?: number) {
  return useQuery({
    queryKey: [PROGRAM_KEY, 'calendar', from, to, perspective, id],
    queryFn: async () => (await api.get<CalendarView>('v1/program/calendar', {
      params: { from, to, perspective, ...(id ? { id } : {}) },
    })).data,
    enabled: perspective === 'CENTER' || perspective === 'MINE' || !!id,
  })
}

/** Whether the current year's program is published, and its conflict counts. */
export function usePublication(enabled: boolean) {
  return useQuery({
    queryKey: [PROGRAM_KEY, 'publication'],
    queryFn: async () => (await api.get<PublicationView>('v1/program/publication')).data,
    enabled,
  })
}

export function useRooms(enabled: boolean) {
  return useQuery({
    queryKey: [PROGRAM_KEY, 'rooms'],
    queryFn: async () => (await api.get<RoomView[]>('v1/program/rooms')).data,
    enabled,
    staleTime: 10 * 60_000,
  })
}

/** The center's sets of numbered hours with their versions of hour times (SCH-TT-002). */
export function useHourSets() {
  return useQuery({
    queryKey: [PROGRAM_KEY, 'hour-sets'],
    queryFn: async () => (await api.get<HourSetView[]>('v1/program/hour-sets')).data,
  })
}

/** The rule breaks of a timetable line, as the checker would find them on saving (draft: never blocking). */
export async function checkSlot(request: SlotRequest, slotId?: number) {
  return (await api.post<ViolationView[]>('v1/program/slots/check', request, { params: slotId ? { slot: slotId } : {} })).data
}
