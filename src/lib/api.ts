import axios, { AxiosError } from 'axios'
import keycloak, { getAccessToken } from './keycloak'
import { env } from './env'
import i18n from './i18n'
import { createStore } from 'zustand/vanilla'
import { CENTER_HEADER, storedCenter } from './center'

/** Number of API calls in flight; the top progress bar is shown while it is above zero. */
export const activity = createStore(() => ({ pending: 0, failed: false }))

const api = axios.create({ baseURL: env.apiUrl })
api.defaults.headers.post['Content-Type'] = 'application/json'

/** The UI language, which the API answers its messages in. */
export const apiLanguage = () => (i18n.language === 'en' ? 'en' : 'el')

// Attach the Keycloak access token (refreshed when close to expiry), the UI language and the active center
api.interceptors.request.use(async config => {
  const token = await getAccessToken()
  if (token) {
    config.headers.Authorization = `Bearer ${token}`
  }
  config.headers['Accept-Language'] = apiLanguage()
  const center = storedCenter()
  if (center) {
    config.headers[CENTER_HEADER] = String(center)
  }
  activity.setState(state => ({ pending: state.pending + 1, failed: false }))
  return config
})

api.interceptors.response.use(
  response => {
    activity.setState(state => ({ ...state, pending: Math.max(0, state.pending - 1) }))
    return response
  },
  (error: AxiosError) => {
    activity.setState(state => ({ pending: Math.max(0, state.pending - 1), failed: true }))
    if (error.response?.status === 401) {
      signInAgainOnce()
    }
    return Promise.reject(error)
  },
)

const SIGN_IN_AGAIN_KEY = 'malisiova.signInAgainAt'

/**
 * A refused token is renewed by signing in again, at most once a minute. When the API keeps refusing a fresh token
 * (e.g. a Keycloak account with no Malisiova user yet), signing in again cannot help and would loop forever.
 */
function signInAgainOnce() {
  const last = Number(sessionStorage.getItem(SIGN_IN_AGAIN_KEY) ?? 0)
  if (Date.now() - last < 60_000) return
  sessionStorage.setItem(SIGN_IN_AGAIN_KEY, String(Date.now()))
  void keycloak.login()
}

/** RFC 7807 problem details, as the API answers every error (messages already in the requested language). */
export interface ProblemDetail {
  type?: string
  title?: string
  status?: number
  detail?: string
  code?: string
  message?: string
  /** Field-level messages of a validation failure: what the user needs to read. */
  errors?: string[]
}

/** The API's own message when there is one: the field errors, else the detail, else the message. */
export function apiErrorMessage(error: unknown): string | undefined {
  const data = (error as AxiosError<ProblemDetail> | undefined)?.response?.data
  if (!data || typeof data !== 'object') return undefined
  if (data.errors?.length) return data.errors.join(' ')
  return data.detail || data.message || undefined
}

/** Spring Data page as returned by the /search endpoints. */
export interface Page<T> {
  content: T[]
  totalElements: number
  totalPages: number
  number: number
  size: number
}

export default api
