import { test, expect } from '@playwright/test'
import { Api, discoverSeed, allRoles } from '../support/api'
import { selectFirstChild } from './helpers'

test.use({ storageState: 'e2e/.auth/guardian.json' })

test('a guardian chooses a child and sees the four areas', async ({ page }) => {
  await selectFirstChild(page)
  for (const title of ['Βαθμολογίες', 'Παρουσίες', 'Αξιολογήσεις μαθητών', 'Ανακοινώσεις']) {
    await expect(page.locator('.button-card').filter({ hasText: title })).toBeVisible()
  }
})

test('the guardian sidebar keeps their areas and Change student, without staff entries', { tag: '@SEC-NAV-001' }, async ({ page }) => {
  await selectFirstChild(page)
  const menu = page.locator('.mv-sidebar').getByRole('navigation', { name: 'Κύριο μενού' })
  for (const title of ['Βαθμολογίες', 'Παρουσίες', 'Αξιολογήσεις μαθητών', 'Ανακοινώσεις', 'Εκδηλώσεις']) {
    await expect(menu.getByRole('group', { name: 'Σχολείο' }).getByRole('link', { name: title })).toBeVisible()
  }
  await expect(menu.getByRole('link', { name: 'Αλλαγή μαθητή' })).toHaveAttribute('href', '/student-select')
  await expect(menu.getByRole('link', { name: 'Οργάνωση' })).toHaveCount(0)
  await expect(menu.getByRole('link', { name: 'Χρήστες' })).toHaveCount(0)
  await expect(menu.getByRole('group', { name: 'Γραφείο' })).toHaveCount(0)
})

test('the selected child survives a page refresh', async ({ page }) => {
  await selectFirstChild(page)
  await page.goto('/guardian/grades')
  await expect(page).toHaveURL(/\/guardian\/grades$/)
  await expect(page.getByRole('heading', { name: 'Βαθμολογίες' })).toBeVisible()
})

test('grades show per-lesson averages and the history', async ({ page }) => {
  await selectFirstChild(page)
  await page.goto('/guardian/grades')
  await expect(page.locator('.mv-stat').first()).toBeVisible()
  await expect(page.locator('.mv-stat__label').first()).toContainText('μ.ό.')
  await expect(page.locator('.mv-table tbody tr').first()).toBeVisible()
})

test('attendance shows totals and dates in Greek', async ({ page }) => {
  await selectFirstChild(page)
  await page.goto('/guardian/attendance')
  for (const label of ['Απουσίες', 'Αδικαιολόγητες', 'Δικαιολογημένη', 'Καθυστερήσεις']) {
    await expect(page.locator('.mv-stat__label').filter({ hasText: label })).toBeVisible()
  }
  const firstDate = page.locator('.mv-table tbody tr td').first()
  await expect(firstDate).toHaveText(/^(Δευτέρα|Τρίτη|Τετάρτη|Πέμπτη|Παρασκευή|Σάββατο|Κυριακή) \d{2}\/\d{2}\/\d{4}$/)
})

test('only evaluations shared by staff are shown', async ({ page }) => {
  const api = await allRoles()
  const seed = await discoverSeed(api)
  const shared = `Shared ${Date.now()}`
  const privateText = `Private ${Date.now()}`
  await api.teacher.json(api.teacher.post('evaluations', { studentId: seed.childId, periodLabel: 'Α΄ τρίμηνο', content: shared, sharedWithGuardians: true }), 201)
  await api.teacher.json(api.teacher.post('evaluations', { studentId: seed.childId, periodLabel: 'Α΄ τρίμηνο', content: privateText, sharedWithGuardians: false }), 201)
  await Promise.all(Object.values(api).map((a: Api) => a.dispose()))

  await selectFirstChild(page)
  await page.goto('/guardian/evaluations')
  await expect(page.getByText(shared)).toBeVisible()
  await expect(page.getByText(privateText)).toHaveCount(0)
})

test('staff screens are not reachable for guardians', async ({ page }) => {
  await selectFirstChild(page)
  await page.goto('/staff/grades')
  await expect(page).not.toHaveURL(/\/staff\//)
})
