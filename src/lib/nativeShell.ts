import { App } from '@capacitor/app'
import { isNativeApp } from './native'
import { registerPush } from './push'

/**
 * What the Android/iOS app adds around the web app once the user is signed in: Android's back button walks back
 * through the app's pages (and leaves the app on the first one), and the phone registers for push notifications.
 */
export function setUpNativeShell() {
  if (!isNativeApp()) return
  void App.addListener('backButton', ({ canGoBack }) => {
    if (canGoBack) {
      window.history.back()
    } else {
      void App.exitApp()
    }
  })
  registerPush().catch(error => console.warn('Push notifications unavailable', error))
}
