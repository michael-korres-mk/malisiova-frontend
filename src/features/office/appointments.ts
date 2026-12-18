import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import type { components } from '@/api/v1'
import api from '@/lib/api'
import { tKey } from '@/lib/i18n'
import { useSession } from '@/lib/session'
import { RIGHTS } from '@/lib/rights'
import { holdsAny } from '@/lib/access'
import type { AgendaEntry, AgendaKind } from './agenda'
import { OFFICE_KEY } from './queries'

/** Office calendar API (COM-CAL-001): the office's own appointments and the center's booked parent meetings. */
const CALENDAR = 'v1/office/calendar'
const APPOINTMENTS = 'v1/office/appointments'

export type AppointmentKind = components['schemas']['OfficeAppointmentKind']
export type OfficeAppointment = components['schemas']['OfficeAppointmentView']
export type AppointmentRequest = components['schemas']['SaveOfficeAppointmentRequest']
type OfficeCalendarView = components['schemas']['OfficeCalendarView']
type OfficeCalendarItem = components['schemas']['OfficeCalendarItem']

export const APPOINTMENT_KINDS: AppointmentKind[] = ['APPOINTMENT', 'COUNCIL', 'DELIVERY', 'ENROLLMENT_INTERVIEW']

/** Names of the API kinds (appointment kinds and PARENT_MEETING). */
export const APPOINTMENT_KIND_NAMES: Record<string, string> = {
  APPOINTMENT: tKey('Meeting / appointment'),
  COUNCIL: tKey('Council'),
  DELIVERY: tKey('Delivery'),
  ENROLLMENT_INTERVIEW: tKey('Enrollment interview'),
  PARENT_MEETING: tKey('Parent meeting'),
}

/** The colour group an API kind is drawn in. */
export const agendaKind = (kind: string): AgendaKind =>
  kind === 'PARENT_MEETING' ? 'meeting' : kind === 'COUNCIL' ? 'council' : 'appointment'

/** An office calendar item as an agenda entry: appointments can be changed (with calendar_edit), meetings not. */
export function toEntry(item: OfficeCalendarItem): AgendaEntry {
  const refs = item.refs ?? {}
  const people = [refs.teacher?.title, refs.guardian?.title, refs.student?.title].filter(Boolean).join(', ')
  return {
    id: item.id,
    kind: agendaKind(item.kind),
    typeName: APPOINTMENT_KIND_NAMES[item.kind],
    date: item.date,
    startTime: item.startTime,
    endTime: item.endTime,
    title: item.title,
    detail: [item.place, people, item.notes].filter(Boolean).join(' · ') || undefined,
    readOnly: !item.availableActions.includes('edit'),
    appointmentId: refs.appointmentId ?? undefined,
    canceled: item.state === 'CANCELED',
  }
}

/** The office agenda between two days (calendar_view; at most 92 days). */
export function useOfficeAgenda(from: string, to: string) {
  const { hasAuthority } = useSession()
  return useQuery({
    queryKey: [OFFICE_KEY, 'calendar', from, to],
    queryFn: async () => (await api.get<OfficeCalendarView>(CALENDAR, { params: { from, to } })).data.items.map(toEntry),
    enabled: holdsAny(RIGHTS.calendar, hasAuthority),
  })
}

const fetchAppointment = async (id: number) => (await api.get<OfficeAppointment>(`${APPOINTMENTS}/${id}`)).data

export function useAppointment(id?: number) {
  return useQuery({
    queryKey: [OFFICE_KEY, 'appointment', id],
    queryFn: () => fetchAppointment(id!),
    enabled: !!id,
  })
}

/** Loads the appointment as stored now, e.g. after a save was refused as stale (a deleted one throws 404). */
export function useReloadAppointment() {
  const queryClient = useQueryClient()
  return async (id: number) => {
    const latest = await queryClient.fetchQuery({ queryKey: [OFFICE_KEY, 'appointment', id], queryFn: () => fetchAppointment(id), staleTime: 0 })
    void queryClient.invalidateQueries({ queryKey: [OFFICE_KEY, 'calendar'] })
    return latest
  }
}

export function useAppointmentMutations() {
  const queryClient = useQueryClient()
  const refresh = () => queryClient.invalidateQueries({ queryKey: [OFFICE_KEY] })
  return {
    save: useMutation({
      mutationFn: async ({ id, request }: { id?: number, request: AppointmentRequest }) =>
        (id ? await api.put<OfficeAppointment>(`${APPOINTMENTS}/${id}`, request) : await api.post<OfficeAppointment>(APPOINTMENTS, request)).data,
      onSuccess: refresh,
    }),
    remove: useMutation({
      mutationFn: async (id: number) => { await api.delete(`${APPOINTMENTS}/${id}`) },
      // Forget the deleted appointment first: the still-open dialog would otherwise refetch it (404).
      onSuccess: (_, id) => {
        queryClient.removeQueries({ queryKey: [OFFICE_KEY, 'appointment', id] })
        return refresh()
      },
    }),
  }
}
