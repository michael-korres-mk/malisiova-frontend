import { Page, expect } from '@playwright/test'
import { isoDate } from '../support/env'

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

/**
 * Picks the latest day (today or up to three weeks back) on which the chosen group has a stored lesson, and that
 * lesson: attendance and taught material are recorded per dated lesson of a published program.
 */
export async function chooseRecentLesson(page: Page) {
  for (let back = 0; back <= 21; back++) {
    await page.getByLabel('Ημερομηνία').fill(isoDate(-back))
    const lesson = page.getByRole('combobox', { name: /Μάθημα/ }).first()
    await expect(lesson).toBeEnabled()
    await lesson.click()
    const option = page.getByRole('option').first()
    await expect(option).toBeVisible()
    if ((await option.getAttribute('aria-disabled')) !== 'true') {
      await option.click()
      return isoDate(-back)
    }
    await page.keyboard.press('Escape')
  }
  throw new Error('No stored lesson in the last three weeks: publish the program first')
}
