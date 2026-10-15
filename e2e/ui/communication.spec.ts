import { test, expect, type Browser, type Page } from '@playwright/test'
import { chooseOption, expectToast, selectFirstChild } from './helpers'
import { isoDate } from '../support/env'

/**
 * Staff → parent flows of the metadata-driven screens: what staff record (taught material, an announcement,
 * an event) reaches the selected child's parent, who can open it and acknowledge it.
 */
test.describe.configure({ mode: 'serial' })

async function as(browser: Browser, role: 'admin' | 'teacher' | 'guardian'): Promise<Page> {
  const context = await browser.newContext({ storageState: `e2e/.auth/${role}.json`, locale: 'el-GR', timezoneId: 'Europe/Athens' })
  return context.newPage()
}

/** Local date-time (Europe/Athens) for a datetime-local input, offset in hours from now. */
function localDateTime(offsetHours: number) {
  const d = new Date(Date.now() + offsetHours * 3600_000)
  return d.toLocaleString('sv-SE', { timeZone: 'Europe/Athens' }).replace(' ', 'T').slice(0, 16)
}

async function typeRichText(page: Page, text: string) {
  await page.locator('.ProseMirror').click()
  await page.keyboard.type(text)
}

/** Picks every option of a multiple select. */
async function chooseAll(page: Page, label: string) {
  await page.getByRole('combobox', { name: label }).click()
  const options = page.getByRole('option')
  await expect(options.first()).toBeVisible()
  for (let i = 0; i < (await options.count()); i++) await options.nth(i).click()
  await page.keyboard.press('Escape')
}

test('a teacher records taught material with a PDF; the parent finds and opens it', async ({ browser }) => {
  const marker = `Ύλη e2e ${Date.now()}`
  const teacher = await as(browser, 'teacher')
  await teacher.goto('/admin/taught-materials-list')
  await teacher.getByRole('link', { name: 'Νέα Εγγραφή' }).click()
  await expect(teacher).toHaveURL(/\/admin\/taught-materials-edit\?insert=true/)

  await chooseOption(teacher, 'Τάξη')
  await chooseOption(teacher, 'Τμήμα', 'Α1')
  await chooseOption(teacher, 'Μάθημα', 'Μαθηματικά')
  await teacher.getByLabel('Ημερομηνία διδασκαλίας').fill(isoDate())
  await chooseAll(teacher, 'Μαθητές')
  await teacher.getByLabel('Βιβλία').fill('Άλγεβρα Α΄ Λυκείου')
  await typeRichText(teacher, `${marker}: εξισώσεις πρώτου βαθμού.`)
  await teacher.getByTestId('material-pdf-input').setInputFiles({ name: 'askiseis.pdf', mimeType: 'application/pdf', buffer: Buffer.from('%PDF-1.4 e2e') })
  await expect(teacher.getByRole('button', { name: 'askiseis.pdf', exact: true })).toBeVisible()

  await teacher.getByRole('button', { name: 'Αποθήκευση' }).click()
  await expect(teacher).toHaveURL(/\/admin\/taught-materials-list$/)
  await expect(teacher.getByText(marker)).toBeVisible()

  const parent = await as(browser, 'guardian')
  await selectFirstChild(parent)
  await parent.goto('/guardian/taught-materials-list')
  const row = parent.locator('.desktopTable tbody tr').filter({ hasText: marker })
  await expect(row).toBeVisible()
  await row.getByRole('link', { name: 'Διδαχθείσα ύλη' }).click()
  await expect(parent.getByRole('button', { name: 'askiseis.pdf', exact: true })).toBeVisible()
  await expect(parent.getByLabel('Βιβλία')).toHaveValue('Άλγεβρα Α΄ Λυκείου')
  await expect(parent.getByRole('button', { name: 'Αποθήκευση' })).toHaveCount(0) // read-only for parents
})

test('staff publish an announcement; the parent acknowledges it', async ({ browser }) => {
  // Publishing can't be backdated and parents see an announcement once its time has come: publish a minute ahead.
  test.setTimeout(150_000)
  const marker = `Ανακοίνωση e2e ${Date.now()}`
  const staff = await as(browser, 'admin')
  await staff.goto('/admin/announcements-list')
  await staff.getByRole('link', { name: 'Νέα Εγγραφή' }).click()

  await staff.getByLabel('Θέμα').fill(marker)
  await staff.getByLabel('Ημερομηνία Ανακοίνωσης').fill(localDateTime(1 / 60))
  await chooseOption(staff, 'Τάξη')
  await staff.keyboard.press('Escape')
  await chooseOption(staff, 'Τμήμα', 'Α1')
  await staff.keyboard.press('Escape')
  await chooseOption(staff, 'Μορφή Ανακοίνωσης', 'Επείγουσα')
  await typeRichText(staff, 'Το μάθημα της Πέμπτης μεταφέρεται.')
  await staff.getByRole('button', { name: 'Αποθήκευση' }).click()
  await expect(staff).toHaveURL(/\/admin\/announcements-list$/)
  await expect(staff.locator('.desktopTable tbody tr').filter({ hasText: marker })).toBeVisible()

  const parent = await as(browser, 'guardian')
  await selectFirstChild(parent)
  const row = parent.locator('.desktopTable tbody tr').filter({ hasText: marker })
  await expect(async () => {
    await parent.goto('/guardian/announcements-list')
    await expect(row).toBeVisible({ timeout: 5_000 })
  }).toPass({ timeout: 100_000, intervals: [10_000] })
  const acknowledge = row.getByRole('button', { name: 'Έλαβα Γνώση' })
  await expect(acknowledge).toBeEnabled()
  await acknowledge.click()
  await expectToast(parent, 'Έλαβα Γνώση')
  await expect(acknowledge).toBeDisabled()
})

test('the principal creates an event; the parent acknowledges it; staff see the responses', async ({ browser }) => {
  // Like announcements, parents see an event once its publication time has come: publish a minute ahead.
  test.setTimeout(150_000)
  const marker = `Εκδρομή e2e ${Date.now()}`
  const staff = await as(browser, 'admin')
  await staff.goto('/admin/events-list')
  await staff.getByRole('link', { name: 'Νέα Εγγραφή' }).click()

  await staff.getByLabel('Θέμα').fill(marker)
  await chooseOption(staff, 'Είδος εκδήλωσης', 'Εκδρομή')
  await chooseOption(staff, 'Τρόπος συμμετοχής', 'Έγκριση')
  await staff.getByLabel('Ημερομηνία δημοσίευσης').fill(localDateTime(1 / 60))
  await staff.getByLabel('Ημερομηνία Διεξαγωγής').fill(localDateTime(72))
  await staff.getByLabel('Λήξη εκδήλωσης').fill(localDateTime(78))
  await staff.getByLabel('Φορέας Διοργάνωσης').fill('Φροντιστήριο')
  await staff.getByLabel('Δήλωση μέχρι').fill(localDateTime(48))
  await staff.getByLabel('Επιτρεπτή Ημερομηνία Ανάκλησης Δήλωσης').fill(localDateTime(60))
  await chooseOption(staff, 'Τάξη')
  await staff.keyboard.press('Escape')
  await chooseOption(staff, 'Τμήμα', 'Α1')
  await staff.keyboard.press('Escape')
  await typeRichText(staff, 'Επίσκεψη στο Πλανητάριο.')
  await staff.getByRole('button', { name: 'Αποθήκευση' }).click()
  await expect(staff).toHaveURL(/\/admin\/events-list$/)

  const parent = await as(browser, 'guardian')
  await selectFirstChild(parent)
  const row = parent.locator('.desktopTable tbody tr').filter({ hasText: marker })
  await expect(async () => {
    await parent.goto('/guardian/events-list')
    await expect(row).toBeVisible({ timeout: 5_000 })
  }).toPass({ timeout: 100_000, intervals: [10_000] })
  const approve = row.getByRole('button', { name: 'Έγκριση Συμμετοχής' })
  await expect(approve).toBeEnabled()
  await approve.click()
  await expect(approve).toBeDisabled()

  const staffRow = staff.locator('.desktopTable tbody tr').filter({ hasText: marker })
  await staffRow.getByRole('link', { name: 'Λίστα Απαντήσεων' }).click()
  await expect(staff).toHaveURL(/\/admin\/events-responses\/\d+$/)
  await expect(staff.locator('.desktopTable tbody tr').first()).toBeVisible()
})

test('user administration lists users and opens one read-only', async ({ browser }) => {
  const admin = await as(browser, 'admin')
  await admin.goto('/users-list')
  const rows = admin.locator('.desktopTable tbody tr')
  await expect(rows.first()).toBeVisible()
  await rows.filter({ hasText: 'teacher@malisiova.test' }).getByRole('link', { name: 'Προβολή' }).click()
  await expect(admin.getByLabel('E-mail')).toHaveValue('teacher@malisiova.test')
  await expect(admin.getByLabel('E-mail')).toBeDisabled()
})
