import { beforeEach, describe, expect, it, vi } from 'vitest'
import keycloak, { initKeycloak, logout, onBeforeLogout } from './keycloak'
import { isNativeApp } from './native'
import { clearTokens, readTokens, saveTokens } from './secureStore'

vi.mock('./native', () => ({ isNativeApp: vi.fn(() => false) }))
vi.mock('./secureStore', () => ({
  readTokens: vi.fn(() => Promise.resolve(null)),
  saveTokens: vi.fn(() => Promise.resolve()),
  clearTokens: vi.fn(() => Promise.resolve()),
}))

const stored = { token: 'stored-access', refreshToken: 'stored-refresh', idToken: 'stored-id' }
const appReturnUrl = `http://api.test/api/mobile-callback.html?app=${encodeURIComponent(window.location.origin)}`

beforeEach(() => {
  vi.clearAllMocks()
  vi.mocked(isNativeApp).mockReturnValue(false)
  vi.mocked(readTokens).mockResolvedValue(null)
})

describe('in a browser', () => {
  it('signs in with the standard flow and keeps nothing on the device', async () => {
    await initKeycloak()

    expect(keycloak.init).toHaveBeenCalledWith({ adapter: 'default', onLoad: 'login-required', pkceMethod: 'S256', checkLoginIframe: false })
    expect(readTokens).not.toHaveBeenCalled()
  })

  it('returns to the web app after signing out', async () => {
    await logout()

    expect(clearTokens).not.toHaveBeenCalled()
    expect(keycloak.logout).toHaveBeenCalledWith({ redirectUri: 'http://app.test/' })
  })
})

describe('in the mobile app', () => {
  beforeEach(() => {
    vi.mocked(isNativeApp).mockReturnValue(true)
  })

  it('asks for a long-lived (offline) session on first sign-in', async () => {
    await initKeycloak()

    // The redirect flow inside the WebView, not keycloak-js's Cordova adapter (Capacitor defines window.cordova).
    expect(keycloak.init).toHaveBeenCalledWith(expect.objectContaining({ adapter: 'default', onLoad: 'login-required', scope: 'openid offline_access' }))
    // Keycloak returns through the API host's return page, which continues to the app's own origin.
    expect(keycloak.init).toHaveBeenCalledWith(expect.objectContaining({ redirectUri: appReturnUrl }))
    expect(vi.mocked(keycloak.init).mock.calls[0][0]).not.toHaveProperty('refreshToken')
  })

  it('resumes the stored session silently on later launches', async () => {
    vi.mocked(readTokens).mockResolvedValue(stored)

    await initKeycloak()

    expect(keycloak.init).toHaveBeenCalledWith(expect.objectContaining(stored))
  })

  it('stores the tokens in secure storage after sign-in and every refresh', async () => {
    await initKeycloak()
    Object.assign(keycloak, { token: 'fresh-access', refreshToken: 'fresh-refresh', idToken: 'fresh-id' })

    keycloak.onAuthSuccess?.()
    keycloak.onAuthRefreshSuccess?.()

    expect(saveTokens).toHaveBeenCalledTimes(2)
    expect(saveTokens).toHaveBeenLastCalledWith({ token: 'fresh-access', refreshToken: 'fresh-refresh', idToken: 'fresh-id' })
  })

  it('forgets the session when it can no longer be refreshed', async () => {
    await initKeycloak()

    keycloak.onAuthRefreshError?.()

    expect(clearTokens).toHaveBeenCalled()
  })

  it('signs out after the tasks that need the session, forgets it, and returns to the app', async () => {
    const order: string[] = []
    onBeforeLogout(async () => {
      order.push('unregister push')
    })
    vi.mocked(clearTokens).mockImplementation(async () => {
      order.push('clear tokens')
    })
    vi.mocked(keycloak.logout).mockImplementation(async () => {
      order.push('logout')
    })

    await logout()

    expect(order).toEqual(['unregister push', 'clear tokens', 'logout'])
    expect(keycloak.logout).toHaveBeenCalledWith({ redirectUri: appReturnUrl })
  })
})
