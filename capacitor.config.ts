import { existsSync, readFileSync } from 'node:fs'
import type { CapacitorConfig } from '@capacitor/cli'

/**
 * The Android and iOS apps wrap the built web app (dist/).
 *
 * CAP_ENV=dev targets the local stack (.env.mobile-dev: plain http, reached from the emulator through `adb reverse`);
 * otherwise the store build (.env.mobile: https only). The Keycloak login pages open inside the app instead of the
 * system browser, so the app looks the same from sign-in on (allowNavigation).
 */
const dev = process.env.CAP_ENV === 'dev'
const envFile = dev ? '.env.mobile-dev' : '.env.mobile'

/**
 * Hosts whose pages stay inside the app: Keycloak (the login pages) and the API (its mobile-callback.html return page,
 * which continues from Keycloak to the app).
 */
function inAppHosts(): string[] {
  if (!existsSync(envFile)) {
    console.warn(`capacitor.config.ts: ${envFile} not found (see .env.mobile.example); the login page will open in the browser.`)
    return []
  }
  const lines = readFileSync(envFile, 'utf8').split(/\r?\n/)
  const hostOf = (key: string) => {
    const line = lines.find(entry => entry.startsWith(`${key}=`))
    return line ? new URL(line.slice(key.length + 1).trim()).hostname : undefined
  }
  return [...new Set([hostOf('VITE_KEYCLOAK_URL'), hostOf('VITE_API_URL')].filter((host): host is string => !!host))]
}

const config: CapacitorConfig = {
  appId: 'gr.licnosoft.malisiova',
  appName: 'Malisiova',
  webDir: 'dist',
  server: {
    // The app's own origin: https://app.malisiova.local (Android), capacitor://app.malisiova.local (iOS).
    // Keycloak (malisiova-mobile) and the API's CORS settings allow exactly these.
    hostname: 'app.malisiova.local',
    androidScheme: 'https',
    allowNavigation: inAppHosts(),
    // The local stack has no TLS: allow plain http on the emulator only.
    cleartext: dev,
  },
  android: {
    allowMixedContent: dev,
  },
}

export default config