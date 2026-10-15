import { Page, expect } from '@playwright/test'

/** Opens a select (combobox) by its label and picks an option (first one when no text is given). */
export async function chooseOption(page: Page, label: string, optionText?: string) {
  await page.getByRole('combobox', { name: label }).first().click()
  const options = page.getByRole('option')
  const option = optionText ? options.filter({ hasText: optionText }).first() : options.first()
  await expect(option).toBeVisible()
  await option.click()
}

/** A toast (snackbar) with the given text. */
export async function expectToast(page: Page, text: string | RegExp) {
  await expect(page.locator('.notistack-SnackbarContainer').getByText(text).first()).toBeVisible()
}

/** Guardians pick which child to view before anything else. */
export async function selectFirstChild(page: Page) {
  await page.goto('/student-select')
  await page.getByRole('radio').first().check()
  await page.getByRole('button', { name: 'Συνέχεια' }).click()
  await expect(page).toHaveURL(/\/guardian$/)
}
