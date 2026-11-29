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
  // Always the plain redirect flow: keycloak-js would otherwise pick its Cordova adapter in the apps (Capacitor
  // defines window.cordova), which returns to http://localhost through an in-app browser plugin.
  adapter: 'default',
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
  return keycloak.init({ ...baseOptions, scope: 'openid offline_access', redirectUri: appReturnUrl(), ...(stored ?? {}) })
}

/**
 * Where Keycloak sends the apps back to after sign-in and sign-out: a return page on the API's host
 * (mobile-callback.html in the backend), which continues to the app's own origin (https://app.malisiova.local on
 * Android, capacitor://app.malisiova.local on iOS). Android's WebView cannot follow Keycloak's HTTP redirect into the
 * app's origin directly.
 */
function appReturnUrl() {
  return `${env.apiUrl}mobile-callback.html?app=${encodeURIComponent(window.location.origin)}`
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
  return keycloak.logout({ redirectUri: isNativeApp() ? appReturnUrl() : env.appUrl })
}

export default keycloak
