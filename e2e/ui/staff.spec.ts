import { test, expect } from '@playwright/test'
import { chooseOption, expectToast, chooseRecentLesson } from './helpers'

test.use({ storageState: 'e2e/.auth/teacher.json' })

test('the sidebar shows the white Malisiova logo on brand green', { tag: '@SEC-NAV-001' }, async ({ page }) => {
  await page.goto('/admin')
  const brand = page.locator('.mv-sidebar__brand')
  await expect(brand).toHaveCSS('background-color', 'rgb(42, 122, 69)') // #2a7a45
  const logo = brand.getByRole('img', { name: 'Malisiova' })
  await expect(logo).toBeVisible()
  expect(await logo.evaluate((img: HTMLImageElement) => img.naturalWidth)).toBeGreaterThan(0)
  await expect(page.locator('.mv-topbar').getByRole('button', { name: 'Μενού λογαριασμού' })).toBeVisible()
})

test('the staff dashboard offers the four academic areas', async ({ page }) => {
  await page.goto('/admin')
  for (const title of ['Παρουσίες', 'Βαθμολογίες', 'Αξιολογήσεις μαθητών', 'Ανακοινώσεις']) {
    await expect(page.locator('.button-card').filter({ hasText: title })).toBeVisible()
  }
  // The school year and the role sit at the bottom of the sidebar (years only)
  await expect(page.locator('.mv-sidebar__foot')).toContainText(/Εκπαιδευτική περίοδος:\s*\d{4}-\d{4}/)
  await expect(page.locator('.mv-sidebar__foot')).toContainText('Σύνδεση ως')
  await expect(page.getByText('Χρήστης:')).toHaveCount(0)
})

test('a teacher is offered only the areas the teacher holds a right for', { tag: '@SEC-NAV-001' }, async ({ page }) => {
  await page.goto('/admin')
  const menu = page.locator('.mv-sidebar').getByRole('navigation', { name: 'Κύριο μενού' })
  const school = menu.getByRole('group', { name: 'Σχολείο' })
  for (const title of ['Παρουσίες', 'Βαθμολογίες', 'Αξιολογήσεις μαθητών', 'Ανακοινώσεις', 'Διδαχθείσα ύλη']) {
    await expect(school.getByRole('link', { name: title })).toBeVisible()
  }
  // No structure, student, school-year or program-change rights; no Office entries yet
  await expect(menu.getByRole('link', { name: 'Οργάνωση' })).toHaveCount(0)
  await expect(menu.getByRole('link', { name: 'Αλλαγές προγράμματος' })).toHaveCount(0)
  await expect(page.locator('.button-card').filter({ hasText: 'Οργάνωση' })).toHaveCount(0)
  await expect(menu.getByRole('group', { name: 'Γραφείο' })).toHaveCount(0)
})

test('a teacher who types the users address is refused, and keeps the menu', { tag: '@SEC-NAV-001' }, async ({ page }) => {
  await page.goto('/users-list')
  await expect(page.getByRole('heading', { name: 'Δεν επιτρέπεται η πρόσβαση' })).toBeVisible()
  await expect(page).toHaveURL(/\/users-list$/)
  await expect(page.locator('.desktopTable')).toHaveCount(0)
  await expect(page.locator('.mv-sidebar').getByRole('link', { name: 'Χρήστες' })).toHaveCount(0)
  await page.getByRole('link', { name: 'Επιστροφή στην αρχική' }).click()
  await expect(page).toHaveURL(/\/admin$/)
})

test('events have a menu entry for staff with the right', { tag: '@SEC-NAV-001' }, async ({ page }) => {
  await page.goto('/admin')
  const menu = page.locator('.mv-sidebar').getByRole('navigation', { name: 'Κύριο μενού' })
  await menu.getByRole('link', { name: 'Εκδηλώσεις' }).click()
  await expect(page).toHaveURL(/\/admin\/events-list/)
  await expect(menu.getByRole('link', { name: 'Εκδηλώσεις' })).toHaveAttribute('aria-current', 'page')
})

test('the search box takes Ctrl K and says search is coming', { tag: '@SEC-NAV-001' }, async ({ page }) => {
  await page.goto('/admin')
  const search = page.getByRole('searchbox', { name: 'Αναζήτηση παντού' })
  await expect(search).toBeVisible()
  await expect(search).not.toBeFocused()
  await page.keyboard.press('Control+k')
  await expect(search).toBeFocused()
  await search.fill('Μαθηματικά')
  await expect(page.getByText('Η αναζήτηση έρχεται σύντομα')).toBeVisible()
})

test('take attendance for a lesson', async ({ page }) => {
  await page.goto('/staff/attendance')
  await chooseRecentLesson(page)

  const rows = page.locator('.mv-roster__row')
  await expect(rows.first()).toBeVisible()
  const count = await rows.count()
  // Earlier runs may have saved this lesson today; end on a status that differs from the saved one, or there is nothing to save.
  const savedAbsent = (await rows.last().getByRole('button', { name: 'Απών' }).getAttribute('aria-pressed')) === 'true'
  const finalStatus = savedAbsent ? 'Καθυστέρηση' : 'Απών'

  await page.getByRole('button', { name: 'Όλοι παρόντες' }).click()
  await expect(page.getByText(`Καταχωρίστηκαν: ${count}/${count}`)).toBeVisible()

  // The "justified" box is available only for absences/lateness. Earlier runs may already have
  // recorded this lesson, so set "present" explicitly (clicking an active choice would clear it).
  const last = rows.last()
  const present = last.getByRole('button', { name: 'Παρών' })
  if ((await present.getAttribute('aria-pressed')) !== 'true') {
    await present.click()
  }
  await expect(last.getByRole('checkbox')).toBeDisabled()
  await last.getByRole('button', { name: finalStatus }).click()
  await expect(last.getByRole('checkbox')).toBeEnabled()

  await page.getByRole('button', { name: 'Αποθήκευση παρουσιών' }).click()
  await expectToast(page, 'Οι παρουσίες αποθηκεύτηκαν')

  await page.getByRole('tab', { name: 'Σύνολα τμήματος' }).click()
  await expect(page.locator('.mv-table tbody tr')).toHaveCount(count)
})

test('grade entry rejects values outside 0–20 before saving', async ({ page }) => {
  await page.goto('/staff/grades')
  await page.getByRole('link', { name: 'Νέο διαγώνισμα' }).click()
  await expect(page).toHaveURL(/\/staff\/grades-edit\?.*mode=new/)
  await chooseOption(page, 'Μάθημα')

  const gradeInputs = page.getByPlaceholder('Χωρίς βαθμό')
  const publish = page.getByRole('button', { name: 'Δημοσίευση στους γονείς' })

  // An invalid grade is flagged as it is typed, and the test is not saved.
  await gradeInputs.first().fill('22')
  await expect(gradeInputs.first()).toHaveAttribute('aria-invalid', 'true')
  await publish.click()
  await expect(page.getByRole('alert')).toContainText('Διορθώστε τα επισημασμένα πεδία.')
  await expect(page).toHaveURL(/\/staff\/grades-edit/)

  await gradeInputs.first().fill('16,5')
  await gradeInputs.nth(1).fill('12')
  await expect(gradeInputs.first()).toHaveAttribute('aria-invalid', 'false')
  await publish.click()
  await expectToast(page, 'Οι βαθμοί δημοσιεύτηκαν στους γονείς')
  // Back on the list, still on the same class (kept in the URL)
  await expect(page).toHaveURL(/\/staff\/grades\?department=\d+$/)
  await expect(page.locator('.mv-table tbody tr').filter({ hasText: 'Δημοσιευμένο' }).first()).toBeVisible()
})

test('sidebar on wide screens, left drawer on narrow ones, account menu with logout', { tag: '@SEC-NAV-001' }, async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto('/admin')
  const sidebar = page.locator('.mv-sidebar')
  expect((await sidebar.boundingBox())!.x).toBeLessThan(1)
  const menu = sidebar.getByRole('navigation', { name: 'Κύριο μενού' })
  await menu.getByRole('link', { name: 'Βαθμολογίες' }).click()
  await expect(page).toHaveURL(/\/staff\/grades(\?department=\d+)?$/)
  await expect(menu.getByRole('link', { name: 'Βαθμολογίες' })).toHaveAttribute('aria-current', 'page')
  await expect(page.getByRole('button', { name: 'Άνοιγμα μενού' })).toHaveCount(0)
  // Breadcrumbs and the language sit in the page header beside the sidebar
  await expect(page.locator('.mv-topbar').getByRole('navigation', { name: 'Διαδρομή πλοήγησης' })).toContainText('Αρχική')
  await expect(page.locator('.mv-topbar').getByRole('button', { name: 'Ελληνικά' })).toHaveAttribute('aria-pressed', 'true')

  // Account menu (not clicking Logout: it would end the shared test session)
  await page.getByRole('button', { name: 'Μενού λογαριασμού' }).click()
  await expect(page.getByRole('button', { name: 'Αποσύνδεση' })).toBeVisible()
  await page.keyboard.press('Escape')

  // Narrow screen (below 1024px): the green bar; the same entries move into a drawer on the left
  await page.setViewportSize({ width: 390, height: 844 })
  await expect(sidebar).toHaveCount(0)
  await expect(page.locator('.mv-header')).toHaveCSS('background-color', 'rgb(42, 122, 69)')
  await page.getByRole('button', { name: 'Άνοιγμα μενού' }).click()
  const drawer = page.locator('#mv-nav-drawer')
  await expect(drawer).toBeVisible()
  expect((await drawer.boundingBox())!.x).toBeLessThan(10)
  await expect(drawer.getByRole('group', { name: 'Σχολείο' })).toBeVisible()
  await drawer.getByRole('link', { name: 'Παρουσίες' }).click()
  await expect(page).toHaveURL(/\/staff\/attendance(\?department=\d+)?$/)
  await expect(drawer).toBeHidden()
})

test('grades and evaluations are paged; announcements have no response-list action', async ({ page }) => {
  await page.goto('/staff/grades')
  const pager = page.locator('.mv-list__footer')
  await expect(pager).toBeVisible()
  await expect(pager).toContainText(/Εμφανίζονται 1–\d+ από \d+/)
  // One page of at most 10 rows (the default page size), whatever the database holds
  const total = Number((await pager.textContent())!.match(/από (\d+)/)![1])
  await expect(page.locator('.mv-paged-table tbody tr')).toHaveCount(Math.min(total, 10))

  await page.goto('/staff/evaluations')
  await chooseOption(page, 'Μαθητής/τρια')
  await expect(page.locator('.mv-list__footer')).toBeVisible()

  await page.goto('/admin/announcements-list')
  await expect(page.locator('.desktopTable tbody tr').first()).toBeVisible()
  await expect(page.getByText('Απαντήσεις γονέων')).toHaveCount(0)
})

test('attach the test paper as a PDF to a draft', async ({ page }) => {
  const marker = `PDF e2e ${Date.now()}`
  await page.goto('/staff/grades')
  await page.getByRole('link', { name: 'Νέο διαγώνισμα' }).click()
  await chooseOption(page, 'Μάθημα')
  await page.getByLabel('Περιγραφή (προαιρετικά)').fill(marker)

  await page.getByTestId('test-pdf-input').setInputFiles({
    name: 'diagonisma.pdf',
    mimeType: 'application/pdf',
    buffer: Buffer.from('%PDF-1.4 e2e test paper'),
  })
  await expect(page.getByRole('button', { name: 'diagonisma.pdf' })).toBeVisible()

  await page.getByPlaceholder('Χωρίς βαθμό').first().fill('15')
  await page.getByRole('button', { name: 'Αποθήκευση ως πρόχειρο' }).click()
  await expectToast(page, 'Το πρόχειρο αποθηκεύτηκε')

  // Back on the list of the same class (kept in the URL); reopen the draft: the PDF is still attached
  await expect(page).toHaveURL(/\/staff\/grades\?department=\d+$/)
  await page.locator('.mv-table tbody tr').filter({ hasText: 'Πρόχειρο' }).first().getByRole('link', { name: 'Συνέχεια' }).click()
  await expect(page.getByLabel('Περιγραφή (προαιρετικά)')).toHaveValue(marker)
  await expect(page.getByRole('button', { name: 'diagonisma.pdf' })).toBeVisible()
})

test('write an evaluation and share it with parents', async ({ page }) => {
  const marker = `UI e2e ${Date.now()}`
  await page.goto('/staff/evaluations')
  await chooseOption(page, 'Μαθητής/τρια')
  await page.getByRole('link', { name: 'Νέα αξιολόγηση' }).click()
  await expect(page).toHaveURL(/\/staff\/evaluations-edit\?.*student=\d+/)

  await page.getByLabel('Περίοδος (π.χ. Α΄ τρίμηνο)').fill('Α΄ τρίμηνο')
  await page.getByRole('textbox', { name: 'Αξιολόγηση', exact: true }).fill(`${marker}: πολύ καλή πρόοδος.`)
  await expect(page.getByText('Ιδιωτική (μόνο για το προσωπικό)')).toBeVisible()
  await page.getByRole('switch').check()
  await expect(page.getByText('Ορατή στους γονείς').first()).toBeVisible()

  await page.getByRole('button', { name: 'Αποθήκευση', exact: true }).click()
  await expectToast(page, 'Η αξιολόγηση αποθηκεύτηκε')
  // Back on the list, still on the same student (kept in the URL)
  await expect(page).toHaveURL(/\/staff\/evaluations\?department=\d+&student=\d+$/)
  const card = page.locator('article').filter({ hasText: marker })
  await expect(card).toBeVisible()
  await expect(card.locator('.mv-status--info')).toContainText('Ορατή στους γονείς')
})
