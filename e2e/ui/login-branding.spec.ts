import { test, expect } from '@playwright/test'

/**
 * The Keycloak login page uses the Malisiova theme and shows the tenant's logo, resolved from the
 * application's domain (localhost maps to the "ena" tenant in development).
 */
test.use({ storageState: { cookies: [], origins: [] } }) // signed out

test('login page shows the tenant logo and the brand colours', async ({ page }) => {
  await page.goto('/')
  await expect(page).toHaveURL(/\/realms\/malisiova\/protocol\/openid-connect\/auth/)

  const logo = page.locator('.mv-tenant-logo img')
  await expect(logo).toBeVisible()
  await expect(logo).toHaveAttribute('src', /\/img\/tenants\/ena\.png$/)
  expect(await logo.evaluate((img: HTMLImageElement) => img.naturalWidth)).toBeGreaterThan(0)
  await expect(page.locator('html')).toHaveAttribute('data-tenant', 'ena')

  await expect(page.locator('#kc-login')).toHaveCSS('background-color', 'rgb(42, 122, 69)') // #2a7a45

  // Malisiova logo on the band (realm name kept as text for screen readers) and the Malisiova favicon
  const header = page.locator('#kc-header-wrapper')
  await expect(header).toHaveCSS('background-image', /malisiova-logo\.png/)
  await expect(header).toHaveText('Malisiova')
  const favicon = await page.locator('link[rel="icon"]').getAttribute('href')
  expect(favicon).toMatch(/\/login\/malisiova\/img\/favicon\.ico$/)
  expect((await page.request.get(new URL(favicon!, page.url()).href)).status()).toBe(200)
})

test('the logo stays after a failed sign-in, when the URL no longer names the app', async ({ page }) => {
  await page.goto('/')
  await page.locator('#username').fill('teacher')
  await page.locator('#password').fill('definitely-wrong')
  await page.locator('#kc-login').click()

  await expect(page.locator('#input-error, .kc-feedback-text').first()).toBeVisible()
  expect(page.url()).not.toContain('redirect_uri')
  await expect(page.locator('.mv-tenant-logo img')).toBeVisible()
})
