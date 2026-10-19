import { Capacitor } from '@capacitor/core'

/** Running inside the Android or iOS app (Capacitor) rather than a browser. */
export const isNativeApp = () => Capacitor.isNativePlatform()
