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

function keycloakHost(): string | undefined {
  if (!existsSync(envFile)) {
    console.warn(`capacitor.config.ts: ${envFile} not found (see .env.mobile.example); the login page will open in the browser.`)
    return undefined
  }
  const line = readFileSync(envFile, 'utf8').split(/\r?\n/).find(entry => entry.startsWith('VITE_KEYCLOAK_URL='))
  return line ? new URL(line.slice('VITE_KEYCLOAK_URL='.length).trim()).hostname : undefined
}

const host = keycloakHost()

const config: CapacitorConfig = {
  appId: 'gr.licnosoft.malisiova',
  appName: 'Malisiova',
  webDir: 'dist',
  server: {
    // The app's own origin: https://app.malisiova.local (Android), capacitor://app.malisiova.local (iOS).
    // Keycloak (malisiova-mobile) and the API's CORS settings allow exactly these.
    hostname: 'app.malisiova.local',
    androidScheme: 'https',
    allowNavigation: host ? [host] : [],
    // The local stack has no TLS: allow plain http on the emulator only.
    cleartext: dev,
  },
  android: {
    allowMixedContent: dev,
  },
}

export default config