import { test as setup, expect } from '@playwright/test'
import { passwordFor, Role } from '../support/env'

/**
 * Signs in through the real Keycloak login page once per role and stores the session
 * (Keycloak SSO cookie). The UI specs reuse it, so keycloak-js signs them in silently.
 */
for (const role of ['admin', 'secretariat', 'teacher', 'guardian'] as Role[]) {
  setup(`sign in as ${role}`, async ({ page }) => {
    await page.goto('/')
    await expect(page).toHaveURL(/\/realms\/malisiova\/protocol\/openid-connect\/auth/)
    await page.locator('#username').fill(role)
    await page.locator('#password').fill(passwordFor(role))
    await page.locator('#kc-login').click()

    // Back in the app: staff land on their dashboard, guardians choose a child first.
    await expect(page).toHaveURL(role === 'guardian' ? /\/student-select/ : /\/admin/)
    await page.context().storageState({ path: `e2e/.auth/${role}.json` })
  })
}
