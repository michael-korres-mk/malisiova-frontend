import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { RouterProvider } from '@tanstack/react-router'
import { QueryClientProvider } from '@tanstack/react-query'
import { ThemeProvider } from '@mui/material/styles'
import CssBaseline from '@mui/material/CssBaseline'
import { SnackbarProvider } from 'notistack'
import i18n from '@/lib/i18n'
import '@/styles/design-system.css'
import { isAxiosError } from 'axios'
import { initKeycloak, logout } from '@/lib/keycloak'
import { loadProfile } from '@/lib/session'
import { setUpNativeShell } from '@/lib/nativeShell'
import { queryClient } from '@/lib/queryClient'
import { theme } from '@/lib/theme'
import { createAppRouter } from './router'

const root = createRoot(document.getElementById('root')!)

// Sign in through Keycloak and load the profile before rendering: the app has no anonymous pages, and the
// routes' role guards need the profile.
initKeycloak()
  .then(() => loadProfile())
  .then(() => {
    const router = createAppRouter()
    root.render(
      <StrictMode>
        <ThemeProvider theme={theme}>
          <CssBaseline />
          <QueryClientProvider client={queryClient}>
            <SnackbarProvider maxSnack={3} autoHideDuration={5000} anchorOrigin={{ vertical: 'top', horizontal: 'right' }}>
              <RouterProvider router={router} />
            </SnackbarProvider>
          </QueryClientProvider>
        </ThemeProvider>
      </StrictMode>,
    )
    setUpNativeShell()
  })
  .catch(error => {
    console.error(error)
    // Signed in with Keycloak, but the API refuses the profile: the account has no Malisiova user (yet).
    const notSetUp = isAxiosError(error) && error.response?.status === 401
    root.render(
      <div style={{ padding: 32, fontFamily: 'system-ui, sans-serif' }}>
        <h1>Malisiova</h1>
        <p>{i18n.t(notSetUp ? 'Your account is not set up in Malisiova yet' : 'Sign-in failed, please try again shortly')}</p>
        {notSetUp && <button type="button" onClick={() => void logout()}>{i18n.t('Logout')}</button>}
      </div>,
    )
  })
