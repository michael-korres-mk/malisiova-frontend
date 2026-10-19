import { beforeEach, describe, expect, it, vi } from 'vitest'
import { PushNotifications } from '@capacitor/push-notifications'
import api from './api'
import { env } from './env'
import { onBeforeLogout } from './keycloak'
import { isNativeApp } from './native'
import { registerPush } from './push'

vi.mock('@capacitor/push-notifications', () => ({
  PushNotifications: {
    requestPermissions: vi.fn(),
    removeAllListeners: vi.fn(() => Promise.resolve()),
    addListener: vi.fn(() => Promise.resolve({ remove: vi.fn() })),
    register: vi.fn(() => Promise.resolve()),
    unregister: vi.fn(() => Promise.resolve()),
  },
}))
vi.mock('./api', () => ({ default: { post: vi.fn(() => Promise.resolve({})), delete: vi.fn(() => Promise.resolve({})) } }))
vi.mock('./env', () => ({ env: { pushEnabled: true } }))
vi.mock('./keycloak', () => ({ onBeforeLogout: vi.fn() }))
vi.mock('./native', () => ({ isNativeApp: vi.fn(() => true) }))
vi.mock('./secureStore', () => ({ deviceId: vi.fn(() => Promise.resolve('device-1')) }))

/** The handler the app registered for an event of the push plugin. */
function listener(event: string) {
  const call = vi.mocked(PushNotifications.addListener).mock.calls.find(([name]) => name === event)
  return call?.[1] as unknown as (payload: unknown) => void
}

beforeEach(() => {
  vi.clearAllMocks()
  vi.mocked(isNativeApp).mockReturnValue(true)
  env.pushEnabled = true
  vi.mocked(PushNotifications.requestPermissions).mockResolvedValue({ receive: 'granted' })
})

describe('push notifications in the mobile app', () => {
  it('registers the device token with the server once the phone allows notifications', async () => {
    await registerPush()

    expect(PushNotifications.register).toHaveBeenCalled()
    listener('registration')({ value: 'fcm-token' })
    expect(api.post).toHaveBeenCalledWith('firebase-tokens', { deviceSerial: 'device-1', token: 'fcm-token' })
  })

  it('removes the device from the server before signing out', async () => {
    await registerPush()
    const beforeLogout = vi.mocked(onBeforeLogout).mock.calls[0][0]

    await beforeLogout()

    expect(api.delete).toHaveBeenCalledWith('firebase-tokens/device-1')
    expect(PushNotifications.unregister).toHaveBeenCalled()
  })

  it('does nothing when the user declines notifications', async () => {
    vi.mocked(PushNotifications.requestPermissions).mockResolvedValue({ receive: 'denied' })

    await registerPush()

    expect(PushNotifications.register).not.toHaveBeenCalled()
    expect(onBeforeLogout).not.toHaveBeenCalled()
  })

  it('stays off in browsers and until Firebase is configured', async () => {
    vi.mocked(isNativeApp).mockReturnValue(false)
    await registerPush()

    vi.mocked(isNativeApp).mockReturnValue(true)
    env.pushEnabled = false
    await registerPush()

    expect(PushNotifications.requestPermissions).not.toHaveBeenCalled()
  })
})
