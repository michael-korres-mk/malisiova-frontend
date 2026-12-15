import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { AxiosError, AxiosHeaders, type AxiosAdapter, type InternalAxiosRequestConfig } from 'axios'
import keycloak from './keycloak'
import i18n from './i18n'
import api, { activity, apiErrorMessage, apiLanguage } from './api'
import { storeCenter } from './center'

const problem = (status: number, data: unknown) => {
  const config = { headers: new AxiosHeaders() } as InternalAxiosRequestConfig
  return new AxiosError('failed', String(status), config, null, { status, statusText: '', headers: {}, config, data })
}

describe('apiErrorMessage', () => {
  it('prefers the field errors, joined', () => {
    expect(apiErrorMessage(problem(400, { detail: 'Invalid', message: 'Invalid', errors: ['Grade 0–20.', 'Date required.'] })))
      .toBe('Grade 0–20. Date required.')
  })

  it('falls back to the detail, then the message', () => {
    expect(apiErrorMessage(problem(403, { title: 'Forbidden', detail: 'Not your class', message: 'Other' }))).toBe('Not your class')
    expect(apiErrorMessage(problem(404, { message: 'Not found', errors: [] }))).toBe('Not found')
  })

  it('has nothing to say without a problem body', () => {
    expect(apiErrorMessage(problem(500, null))).toBeUndefined()
    expect(apiErrorMessage(problem(500, 'Bad gateway'))).toBeUndefined()
    expect(apiErrorMessage(new Error('network'))).toBeUndefined()
    expect(apiErrorMessage(undefined)).toBeUndefined()
  })
})

describe('requests', () => {
  const sent: InternalAxiosRequestConfig[] = []
  let release = () => {}
  const original = api.defaults.adapter

  beforeEach(() => {
    sent.length = 0
    sessionStorage.clear()
    const adapter: AxiosAdapter = config => {
      sent.push(config)
      if (config.url === 'fails') return Promise.reject(problem(401, {}))
      if (config.url === 'slow') return new Promise(resolve => { release = () => resolve({ data: null, status: 200, statusText: 'OK', headers: {}, config }) })
      return Promise.resolve({ data: { ok: true }, status: 200, statusText: 'OK', headers: {}, config })
    }
    api.defaults.adapter = adapter
  })

  afterEach(() => {
    api.defaults.adapter = original
  })

  it('carry the access token and the UI language', async () => {
    await api.get('users/profile')
    expect(sent[0].headers.Authorization).toBe('Bearer test-token')
    expect(sent[0].headers['Accept-Language']).toBe('el')

    await i18n.changeLanguage('en')
    expect(apiLanguage()).toBe('en')
    await api.get('users/profile')
    expect(sent[1].headers['Accept-Language']).toBe('en')
    await i18n.changeLanguage('el')
  })

  it('name the active center, when one is chosen', async () => {
    localStorage.removeItem('malisiova.centerId')
    await api.get('v1/groups')
    expect(sent[0].headers['center-id']).toBeUndefined()
    storeCenter(4)
    await api.get('v1/groups')
    expect(sent[1].headers['center-id']).toBe('4')
    storeCenter(null)
  })

  it('count as activity while in flight', async () => {
    const pending = api.get('slow')
    await vi.waitFor(() => expect(activity.getState().pending).toBe(1))
    release()
    await pending
    expect(activity.getState()).toEqual({ pending: 0, failed: false })
  })

  it('send the user to sign in again when the session has expired', async () => {
    await expect(api.get('fails')).rejects.toBeInstanceOf(AxiosError)
    expect(keycloak.login).toHaveBeenCalled()
    expect(activity.getState().failed).toBe(true)
  })

  it('do not loop through sign-in when the API keeps refusing a fresh token', async () => {
    vi.mocked(keycloak.login).mockClear()
    await expect(api.get('fails')).rejects.toBeInstanceOf(AxiosError)
    await expect(api.get('fails')).rejects.toBeInstanceOf(AxiosError)
    expect(keycloak.login).toHaveBeenCalledTimes(1)
  })
})
