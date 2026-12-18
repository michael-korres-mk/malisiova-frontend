import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import type { components } from '@/api/v1'
import api from '@/lib/api'
import { useSession } from '@/lib/session'
import { RIGHTS } from '@/lib/rights'
import { holdsAny } from '@/lib/access'
import { OFFICE_KEY } from './queries'

/** The active center's shared office mailbox (COM-MAIL-001): its webmail address, set by an administrator (mail_edit). */
const MAIL = 'v1/office/mail'

export type OfficeMail = components['schemas']['OfficeMailView']

export function useWebmail() {
  const { hasAuthority } = useSession()
  return useQuery({
    queryKey: [OFFICE_KEY, 'mail'],
    queryFn: async () => (await api.get<OfficeMail>(MAIL)).data,
    enabled: holdsAny(RIGHTS.mail, hasAuthority),
    staleTime: 5 * 60_000,
  })
}

export function useSaveWebmail() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (webmailUrl: string | null) => (await api.put<OfficeMail>(MAIL, { webmailUrl })).data,
    onSuccess: data => queryClient.setQueryData([OFFICE_KEY, 'mail'], data),
  })
}

/** The address to link to and frame: an https address only, else null (shown as not set). */
export const usableWebmailUrl = (value?: string | null) => (value && validWebmailUrl(value) ? value : null)

/** An absolute https address, as the backend accepts. */
export const validWebmailUrl = (value: string) => {
  try {
    return new URL(value).protocol === 'https:'
  } catch {
    return false
  }
}
