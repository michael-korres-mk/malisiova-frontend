import { test, expect } from '@playwright/test'
import { expectToast } from './helpers'

/**
 * The office (secretary layout): notes, calendar and mail. Needs the backend with the office change sets
 * (0032–0037); the administrator holds every office right, mail_edit included. Each test removes what it adds.
 */
test.describe('office', () => {
  test.use({ storageState: 'e2e/.auth/admin.json' })
  test.describe.configure({ mode: 'serial' })

  test('the Office section and the office home show for a user with the office rights', { tag: ['@ORG-ROL-003', '@SEC-NAV-001'] }, async ({ page }) => {
    await page.goto('/admin')
    const office = page.locator('.mv-sidebar').getByRole('navigation', { name: 'Κύριο μενού' }).getByRole('group', { name: 'Γραφείο' })
    await expect(office.getByRole('link')).toHaveText([/Σημειώσεις/, 'Αλληλογραφία', 'Ημερολόγιο'])
    await expect(page.getByRole('region', { name: 'Σύνοψη' })).toBeVisible()
    await expect(page.getByRole('region', { name: 'Γρήγορες ενέργειες' })).toBeVisible()
  })

  test('a note is added, shared with its author, done and shown under "Show done"', { tag: '@COM-NOTE-001' }, async ({ page }) => {
    const title = `E2E σημείωση ${Date.now()}`
    await page.goto('/office/notes')
    await page.getByRole('button', { name: 'Νέα σημείωση' }).click()
    const form = page.getByRole('dialog', { name: 'Νέα σημείωση' })
    await form.getByLabel('SOS').check()
    await form.getByLabel(/Τίτλος/).fill(title)
    await form.getByRole('button', { name: 'Αποθήκευση' }).click()
    await expectToast(page, 'Η σημείωση προστέθηκε')

    const row = page.getByRole('row').filter({ hasText: title })
    await expect(row.getByText('SOS')).toBeVisible()
    await row.getByRole('checkbox', { name: `Έγινε: ${title}` }).check()
    await expect(row).toHaveCount(0)
    await page.getByLabel('Εμφάνιση ολοκληρωμένων').check()
    await expect(page.getByRole('row').filter({ hasText: title }).getByRole('checkbox')).toBeChecked()

    await page.getByRole('button', { name: `Διαγραφή: ${title}` }).click()
    await page.getByRole('dialog').getByRole('button', { name: 'Διαγραφή' }).click()
    await expectToast(page, 'Η σημείωση διαγράφηκε')
  })

  test('a note changed by someone else meanwhile is not overwritten: the second save is warned and loads the latest version', { tag: '@COM-NOTE-001' }, async ({ page, browser }) => {
    const title = `E2E σημείωση ${Date.now()}`
    await page.goto('/office/notes')
    await page.getByRole('button', { name: 'Νέα σημείωση' }).click()
    const add = page.getByRole('dialog', { name: 'Νέα σημείωση' })
    await add.getByLabel(/Τίτλος/).fill(title)
    await add.getByRole('button', { name: 'Αποθήκευση' }).click()
    await expectToast(page, 'Η σημείωση προστέθηκε')

    // The secretariat opens the same note, shared at the center.
    const other = await browser.newContext({ storageState: 'e2e/.auth/secretariat.json' })
    try {
      const secretary = await other.newPage()
      await secretary.goto('/office/notes')
      await secretary.getByRole('button', { name: `Επεξεργασία: ${title}` }).click()
      const late = secretary.getByRole('dialog', { name: 'Αλλαγή σημείωσης' })
      await expect(late.getByLabel(/Τίτλος/)).toHaveValue(title)

      // Meanwhile the administrator changes it.
      await page.getByRole('button', { name: `Επεξεργασία: ${title}` }).click()
      const first = page.getByRole('dialog', { name: 'Αλλαγή σημείωσης' })
      await first.getByLabel(/Λεπτομέρειες/).fill('Από τη διεύθυνση')
      await first.getByRole('button', { name: 'Αποθήκευση' }).click()
      await expectToast(page, 'Η σημείωση αποθηκεύτηκε')

      await late.getByLabel(/Λεπτομέρειες/).fill('Από τη γραμματεία')
      await late.getByRole('button', { name: 'Αποθήκευση' }).click()
      await expect(late.getByText(/Κάποιος άλλος άλλαξε αυτή τη σημείωση στο μεταξύ/)).toBeVisible()
      await expect(late.getByLabel(/Λεπτομέρειες/)).toHaveValue('Από τη γραμματεία')
      await expect(late.getByRole('button', { name: 'Αποθήκευση' })).toBeDisabled()
      await late.getByRole('button', { name: 'Φόρτωση τελευταίας έκδοσης' }).click()
      await expect(late.getByLabel(/Λεπτομέρειες/)).toHaveValue('Από τη διεύθυνση')
      await expect(late.getByRole('button', { name: 'Αποθήκευση' })).toBeEnabled()
    } finally {
      await other.close()
    }

    await page.getByRole('button', { name: `Διαγραφή: ${title}` }).click()
    await page.getByRole('dialog').getByRole('button', { name: 'Διαγραφή' }).click()
    await expectToast(page, 'Η σημείωση διαγράφηκε')
  })

  test('the calendar opens on the week; an appointment is added, changed and deleted; lessons show on request', { tag: '@COM-CAL-001' }, async ({ page }) => {
    const title = `E2E ραντεβού ${Date.now()}`
    await page.goto('/office/calendar')
    await expect(page.getByRole('button', { name: 'Εβδομάδα' })).toHaveAttribute('aria-pressed', 'true')

    await page.getByRole('button', { name: 'Νέο ραντεβού' }).click()
    const form = page.getByRole('dialog', { name: 'Νέο ραντεβού' })
    await form.getByLabel(/Τίτλος/).fill(title)
    await form.getByLabel(/Χώρος/).fill('Γραφείο')
    await form.getByRole('button', { name: 'Αποθήκευση' }).click()
    await expectToast(page, 'Το ραντεβού προστέθηκε')
    const entry = page.getByRole('button', { name: new RegExp(`10:00–11:00 · ${title}`) })
    await expect(entry).toBeVisible()

    await page.getByLabel('Εμφάνιση μαθημάτων').check()
    await expect(page).toHaveURL(/lessons=true/)

    await entry.click()
    const edit = page.getByRole('dialog', { name: 'Αλλαγή ραντεβού' })
    await expect(edit.getByLabel(/Χώρος/)).toHaveValue('Γραφείο')
    await edit.getByRole('button', { name: 'Διαγραφή' }).click()
    await edit.getByRole('button', { name: 'Διαγραφή' }).click()
    await expectToast(page, 'Το ραντεβού διαγράφηκε')
    await expect(entry).toHaveCount(0)
  })

  test('the administrator sets the webmail address; the mail opens framed and in a new tab', { tag: '@COM-MAIL-001' }, async ({ page }) => {
    await page.goto('/office/mail')
    await page.getByRole('button', { name: 'Διεύθυνση webmail' }).click()
    const form = page.getByRole('dialog', { name: 'Διεύθυνση webmail' })
    const address = form.getByLabel('Διεύθυνση του webmail του κέντρου')
    await address.fill('http://webmail.example.gr')
    await form.getByRole('button', { name: 'Αποθήκευση' }).click()
    await expect(form.getByText('Γράψτε μια διεύθυνση https')).toBeVisible()
    await address.fill('https://webmail.example.gr/')
    await form.getByRole('button', { name: 'Αποθήκευση' }).click()
    await expectToast(page, 'Η διεύθυνση webmail αποθηκεύτηκε')
    await expect(page.getByTitle('Αλληλογραφία κέντρου')).toHaveAttribute('src', 'https://webmail.example.gr/')
    await expect(page.getByRole('link', { name: 'Άνοιγμα σε νέα καρτέλα' })).toHaveAttribute('target', '_blank')

    // Leave the center without an address, as before the test.
    await page.getByRole('button', { name: 'Διεύθυνση webmail' }).click()
    await form.getByLabel('Διεύθυνση του webmail του κέντρου').fill('')
    await form.getByRole('button', { name: 'Αποθήκευση' }).click()
    await expect(page.getByText('Δεν έχει οριστεί ακόμη διεύθυνση webmail για αυτό το κέντρο.')).toBeVisible()
  })
})

test.describe('office for a teacher', () => {
  test.use({ storageState: 'e2e/.auth/teacher.json' })

  test('a teacher has no Office section and is refused at the notes address', { tag: ['@ORG-ROL-003', '@SEC-NAV-001'] }, async ({ page }) => {
    await page.goto('/office/notes')
    await expect(page.getByRole('heading', { name: 'Δεν επιτρέπεται η πρόσβαση' })).toBeVisible()
    await expect(page.locator('.mv-sidebar').getByRole('navigation', { name: 'Κύριο μενού' }).getByRole('group', { name: 'Γραφείο' })).toHaveCount(0)
  })
})
