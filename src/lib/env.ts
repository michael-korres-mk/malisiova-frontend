/** Build-time configuration (see .env.development / .env.example). None of these values are secrets. */
export const env = {
  appUrl: import.meta.env.VITE_APP_URL as string,
  apiUrl: import.meta.env.VITE_API_URL as string,
  keycloakUrl: import.meta.env.VITE_KEYCLOAK_URL as string,
  keycloakRealm: import.meta.env.VITE_KEYCLOAK_REALM as string,
  keycloakClientId: import.meta.env.VITE_KEYCLOAK_CLIENT_ID as string,
  /** Mobile apps: register for push notifications (needs the apps' Firebase configuration). */
  pushEnabled: import.meta.env.VITE_PUSH_ENABLED === '1',
}
