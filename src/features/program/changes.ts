import { useQuery } from '@tanstack/react-query'
import type { AxiosError } from 'axios'
import api from '@/lib/api'
import type { components } from '@/api/v1'
import { PROGRAM_KEY, type CalendarItem, type ViolationView } from './queries'

export type ChangeOperation = components['schemas']['ChangeOperation']
export type ChangeRequest = components['schemas']['ChangeRequest']
export type ChangePreview = components['schemas']['ChangePreview']
export type ChangeView = components['schemas']['ChangeView']
export type ChangeStatus = components['schemas']['ChangeStatus']
export type PendingNoticeView = components['schemas']['PendingNoticeView']

/** The changes to the current year's program, newest first (all, or those in one state). */
export function useChanges(status?: ChangeStatus, enabled = true) {
  return useQuery({
    enabled,
    queryKey: [PROGRAM_KEY, 'changes', status],
    queryFn: async () => (await api.get<ChangeView[]>('v1/program/changes', { params: status ? { status } : {} })).data,
  })
}

/** Notices of changes still waiting to go out at the center. */
export function usePendingNotices() {
  return useQuery({
    queryKey: [PROGRAM_KEY, 'notices'],
    queryFn: async () => (await api.get<PendingNoticeView[]>('v1/program/notices')).data,
  })
}

/** What a change would do, without doing it. */
export async function previewChange(request: ChangeRequest) {
  return (await api.post<ChangePreview>('v1/program/changes/preview', request)).data
}

/**
 * How a step names a lesson of the calendar: a stored lesson by its id, one beyond the stored weeks by its weekly
 * line and day.
 */
export const lessonOf = (item: CalendarItem): Pick<ChangeOperation, 'sessionId' | 'slotId' | 'occurrenceDate'> =>
  item.refs.sessionId ? { sessionId: item.refs.sessionId } : { slotId: item.refs.slotId ?? undefined, occurrenceDate: item.date }

/** The conflicts a refused change came back with (400 error.override_reason_required), if any. */
export const violationsOf = (failure: unknown) =>
  (failure as AxiosError<{ violations?: ViolationView[] }>).response?.data?.violations ?? null

/** A fresh key per attempt, so a retried request is not applied twice. */
export const idempotencyKey = () =>
  typeof crypto !== 'undefined' && 'randomUUID' in crypto ? crypto.randomUUID() : `${Date.now()}-${Math.random()}`

/** Open proposals waiting for the reader's answer, or their children's. */
export function useAwaitingMe(enabled: boolean) {
  return useQuery({
    queryKey: [PROGRAM_KEY, 'proposals', 'awaiting-me'],
    queryFn: async () => (await api.get<ChangeView[]>('v1/program/changes/awaiting-me')).data,
    enabled,
  })
}

/** OPEN proposals the reader answered, for themselves or each child, so the answer can still be changed. */
export function useAnsweredByMe(enabled: boolean) {
  return useQuery({
    queryKey: [PROGRAM_KEY, 'proposals', 'answered-by-me'],
    queryFn: async () => (await api.get<ChangeView[]>('v1/program/changes/answered-by-me')).data,
    enabled,
  })
}

/** The reader's own proposals, newest first, in any state. */
export function useMyProposals(enabled: boolean) {
  return useQuery({
    queryKey: [PROGRAM_KEY, 'proposals', 'mine'],
    queryFn: async () => (await api.get<ChangeView[]>('v1/program/changes/proposed-by-me')).data,
    enabled,
  })
}

/** A teacher's meeting in a lesson's way: a free meeting slot, or one a guardian booked. */
export interface MeetingInWay { meetingId: number; booked: boolean }

/** The meetings the checker found in the way (TEACHER_MEETING, TEACHER_MEETING_BOOKED), with their ids. */
export const meetingsInWay = (violations: ViolationView[] | null | undefined): MeetingInWay[] =>
  (violations ?? []).filter(violation => violation.code === 'TEACHER_MEETING' || violation.code === 'TEACHER_MEETING_BOOKED')
    .flatMap(violation => violation.meetingIds.map(meetingId => ({ meetingId, booked: violation.code === 'TEACHER_MEETING_BOOKED' })))

/** The steps that clear the chosen meetings with the change (SCH-MTG-001, plan D11). */
export const clearingSteps = (cleared: MeetingInWay[], reason: string): ChangeOperation[] => cleared.map(meeting =>
  meeting.booked ? { type: 'CANCEL_MEETING', meetingId: meeting.meetingId, reason: reason.trim() || undefined } : { type: 'REMOVE_MEETING_SLOT', meetingId: meeting.meetingId })
