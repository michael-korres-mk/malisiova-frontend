import '@testing-library/jest-dom/vitest'
import { afterEach, vi } from 'vitest'
import { cleanup, configure } from '@testing-library/react'
import i18n from '@/lib/i18n'

// findBy… / waitFor: room for slow runs (all test files in parallel).
configure({ asyncUtilTimeout: 5000 })

// No Keycloak in unit tests: a signed-in client with a fixed token.
vi.mock('keycloak-js', () => ({
  default: class {
    authenticated = true
    token = 'test-token'
    init = vi.fn(() => Promise.resolve(true))
    updateToken = vi.fn(() => Promise.resolve(true))
    login = vi.fn(() => Promise.resolve())
    logout = vi.fn(() => Promise.resolve())
  },
}))

// jsdom has no matchMedia (MUI's useMediaQuery): every query answers "no", i.e. a wide screen.
Object.defineProperty(window, 'matchMedia', {
  writable: true,
  value: (query: string) => ({
    matches: false, media: query, onchange: null,
    addEventListener: vi.fn(), removeEventListener: vi.fn(), addListener: vi.fn(), removeListener: vi.fn(), dispatchEvent: vi.fn(),
  }),
})

afterEach(async () => {
  cleanup()
  sessionStorage.clear()
  localStorage.clear()
  if (i18n.language !== 'el') await i18n.changeLanguage('el')
})
