import { SecureStorage } from '@aparajita/capacitor-secure-storage'

/**
 * What the mobile app keeps between launches, in the phone's Keychain (iOS) or Keystore (Android); never in web
 * storage. Used only inside the Android/iOS app.
 */
export interface StoredTokens {
  token: string
  refreshToken: string
  idToken?: string
}

const TOKENS_KEY = 'auth.tokens'
const DEVICE_KEY = 'device.id'

export async function readTokens(): Promise<StoredTokens | null> {
  try {
    const value = await SecureStorage.get(TOKENS_KEY)
    if (value && typeof value === 'object' && 'token' in value && 'refreshToken' in value) {
      return value as unknown as StoredTokens
    }
  } catch {
    // Unreadable (e.g. the phone's lock screen was reset): sign in again.
  }
  return null
}

export function saveTokens(tokens: StoredTokens): Promise<void> {
  return SecureStorage.set(TOKENS_KEY, { ...tokens })
}

export async function clearTokens(): Promise<void> {
  try {
    await SecureStorage.remove(TOKENS_KEY)
  } catch {
    // Nothing stored.
  }
}

/** A random id of this installation: the server keeps one push token per device. */
export async function deviceId(): Promise<string> {
  const stored = await SecureStorage.get(DEVICE_KEY).catch(() => null)
  if (typeof stored === 'string') return stored
  const id = typeof crypto.randomUUID === 'function'
    ? crypto.randomUUID()
    : `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`
  await SecureStorage.set(DEVICE_KEY, id)
  return id
}
