import Keycloak, { type KeycloakInitOptions } from 'keycloak-js'
import { env } from './env'
import { isNativeApp } from './native'
import { clearTokens, readTokens, saveTokens } from './secureStore'

// One public client per platform (Authorization Code + PKCE): malisiova-web in browsers, malisiova-mobile in the apps.
const keycloak = new Keycloak({
  url: env.keycloakUrl,
  realm: env.keycloakRealm,
  clientId: env.keycloakClientId,
})

const baseOptions: KeycloakInitOptions = {
  onLoad: 'login-required',
  pkceMethod: 'S256',
  checkLoginIframe: false,
}

/**
 * The app has no anonymous pages: sign in (or resume the session) before anything renders.
 *
 * In the Android/iOS app the Keycloak login page opens inside the app (the WebView), and the tokens are kept in the
 * phone's secure storage with a long-lived offline refresh token: users sign in once, and later launches resume
 * silently until they sign out (or an administrator ends the session).
 */
export async function initKeycloak(): Promise<boolean> {
  if (!isNativeApp()) {
    return keycloak.init(baseOptions)
  }
  keycloak.onAuthSuccess = persistTokens
  keycloak.onAuthRefreshSuccess = persistTokens
  keycloak.onAuthRefreshError = () => void clearTokens()
  const stored = await readTokens()
  return keycloak.init({ ...baseOptions, scope: 'openid offline_access', ...(stored ?? {}) })
}

function persistTokens() {
  if (keycloak.token && keycloak.refreshToken) {
    void saveTokens({ token: keycloak.token, refreshToken: keycloak.refreshToken, idToken: keycloak.idToken })
  }
}

/** Work done while still signed in, just before signing out (e.g. stopping push notifications to this phone). */
const beforeLogout: (() => Promise<void>)[] = []

export function onBeforeLogout(task: () => Promise<void>) {
  beforeLogout.push(task)
}

/** A valid access token, refreshed when it expires within 30 seconds. */
export async function getAccessToken(): Promise<string | undefined> {
  try {
    await keycloak.updateToken(30)
  } catch {
    await keycloak.login()
  }
  return keycloak.token
}

export async function logout() {
  sessionStorage.removeItem('selectedStudent')
  await Promise.allSettled(beforeLogout.map(task => task()))
  if (isNativeApp()) {
    await clearTokens()
  }
  // The apps are served from their own origin (https://app.malisiova.local on Android, capacitor://… on iOS).
  return keycloak.logout({ redirectUri: isNativeApp() ? `${window.location.origin}/` : env.appUrl })
}

export default keycloak
