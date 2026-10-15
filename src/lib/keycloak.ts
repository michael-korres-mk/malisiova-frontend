import Keycloak from 'keycloak-js'
import { env } from './env'

// Single Keycloak client for the SPA (public client, Authorization Code + PKCE).
const keycloak = new Keycloak({
  url: env.keycloakUrl,
  realm: env.keycloakRealm,
  clientId: env.keycloakClientId,
})

/** The app has no anonymous pages: sign in (or resume the session) before anything renders. */
export const initKeycloak = () =>
  keycloak.init({
    onLoad: 'login-required',
    pkceMethod: 'S256',
    checkLoginIframe: false,
  })

/** A valid access token, refreshed when it expires within 30 seconds. */
export async function getAccessToken(): Promise<string | undefined> {
  try {
    await keycloak.updateToken(30)
  } catch {
    await keycloak.login()
  }
  return keycloak.token
}

export function logout() {
  sessionStorage.removeItem('selectedStudent')
  return keycloak.logout({ redirectUri: env.appUrl })
}

export default keycloak
