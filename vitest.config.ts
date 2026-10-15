import { fileURLToPath, URL } from 'node:url'
import { defineConfig } from 'vitest/config'
import react from '@vitejs/plugin-react'

// Unit tests (jsdom). Kept apart from vite.config.ts so the router plugin does not regenerate routes during tests.
export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
    },
  },
  test: {
    environment: 'jsdom',
    setupFiles: ['./src/test/setup.ts'],
    include: ['src/**/*.test.{ts,tsx}'],
    css: false,
    // Typing into MUI forms in jsdom is slow when every test file runs at once.
    testTimeout: 30_000,
    env: {
      VITE_API_URL: 'http://api.test/api/',
      VITE_APP_URL: 'http://app.test/',
      VITE_KEYCLOAK_URL: 'http://keycloak.test',
      VITE_KEYCLOAK_REALM: 'malisiova',
      VITE_KEYCLOAK_CLIENT_ID: 'malisiova-app',
    },
  },
})
