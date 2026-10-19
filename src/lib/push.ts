import { PushNotifications } from '@capacitor/push-notifications'
import api from './api'
import { env } from './env'
import { onBeforeLogout } from './keycloak'
import { isNativeApp } from './native'
import { deviceId } from './secureStore'

/**
 * Push notifications in the mobile apps. After sign-in the phone asks for permission and registers its Firebase
 * token with the server (POST /firebase-tokens, one per device); signing out removes it again.
 *
 * Off until the apps are connected to Firebase (android/app/google-services.json, the APNs key for iOS): build with
 * VITE_PUSH_ENABLED=1 then. Without that configuration, registering would fail on Android.
 */
export async function registerPush(): Promise<void> {
  if (!isNativeApp() || !env.pushEnabled) return
  const permission = await PushNotifications.requestPermissions()
  if (permission.receive !== 'granted') return

  const serial = await deviceId()
  await PushNotifications.removeAllListeners()
  await PushNotifications.addListener('registration', ({ value }) => {
    void api.post('firebase-tokens', { deviceSerial: serial, token: value })
  })
  await PushNotifications.addListener('registrationError', error => console.warn('Push registration failed', error))
  await PushNotifications.register()

  onBeforeLogout(async () => {
    await api.delete(`firebase-tokens/${encodeURIComponent(serial)}`)
    await PushNotifications.unregister()
  })
}
