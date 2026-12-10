import { expect, test } from '@playwright/test'
import { currentYear } from '@/lib/format'
import { devRoutes, routes } from '@/lib/routes'

// The two course listings (Trello #39): «Езици» at /courses and «Професии» at the professions'
// address. The seeded database has no courses, so the real pages show their empty states; the tabs,
// the chips and the sort are checked on the dev pages, which render the same listings with fake
// courses (their logic is in tests/unit/listings.test.ts).

test.describe('«Езици» without courses', () => {
  test('has its hero, a count of none and no filters', async ({ page }) => {
    await page.goto(routes.courses())

    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Езикови курсове')
    await expect(page.getByRole('link', { name: 'Запитване за курс' })).toHaveAttribute(
      'href',
      routes.contact('kursove'),
    )
    await expect(page.getByRole('heading', { level: 2, name: '0 курса' })).toBeVisible()
    await expect(page.getByText('Няма курсове в този изглед.')).toBeVisible()
    await expect(page.getByRole('navigation', { name: 'Курсове по вид' })).toHaveCount(0)
    await expect(page.getByRole('navigation', { name: 'Курсове по език' })).toHaveCount(0)
    await expect(page.getByRole('combobox', { name: 'Сортиране:' })).toHaveCount(0)
  })

  test('counts the languages with a page in the hero’s bubble', async ({ page }) => {
    await page.goto(routes.courses())
    // The seeded database has the English and the Bulgarian pages.
    await expect(page.getByText('2езика')).toBeVisible()
  })

  test('a link to another programme’s category of the old listing goes to that programme', async ({
    request,
  }) => {
    for (const [query, target] of [
      ['kategoria=kompyutarni-kursove', routes.computerCourses()],
      ['kategoria=profesionalno-obuchenie', routes.professions()],
      ['kategoria=obuchenie-s-vaucheri&auditoria=vazrastni', routes.vouchers()],
    ]) {
      const response = await request.get(`${routes.courses()}?${query}`, { maxRedirects: 0 })
      expect(response.status()).toBe(308)
      expect(new URL(response.headers().location, 'http://localhost').pathname).toBe(target)
    }
    // The old language links stay on the listing.
    const kept = await request.get(`${routes.courses()}?kategoria=ezitsi&auditoria=vazrastni`, {
      maxRedirects: 0,
    })
    expect(kept.status()).toBe(200)
  })
})

test.describe('«Професии» without courses', () => {
  test.use({ viewport: { width: 1440, height: 900 } })

  test('has its hero with the number of professions, and the note in place of the cards', async ({
    page,
  }) => {
    await page.goto(routes.professions())

    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Професионално обучение')
    await expect(page.getByText('20професии')).toBeVisible()
    await expect(
      page.getByText(/Курсове за цяла професия или за част от професия, .* степен\./),
    ).toBeVisible()
    await expect(page.getByRole('heading', { level: 2, name: '0 курса' })).toBeVisible()

    const note = page.getByRole('listitem').filter({ hasText: 'Не намирате своята професия?' })
    await expect(note).toContainText('по всяка от 20-те лицензирани професии')
    await expect(note.getByRole('link', { name: 'Запитване за професия' })).toHaveAttribute(
      'href',
      routes.contact('kursove'),
    )
    // No free course yet: the hero doesn't offer the tab.
    await expect(page.getByRole('link', { name: 'Безплатни курсове' })).toHaveCount(0)
  })
})

test.describe('«Езици» with courses (dev page)', () => {
  test.use({ viewport: { width: 1440, height: 900 } })

  const results = (page: import('@playwright/test').Page) =>
    page.locator('#kursove').getByRole('article')

  test('a tab and a language go into the address and narrow the list; Back undoes them', async ({
    page,
  }) => {
    await page.goto(devRoutes.listingLanguages)
    const tabs = page.getByRole('navigation', { name: 'Курсове по вид' })
    const languages = page.getByRole('navigation', { name: 'Курсове по език' })

    await expect(page.getByRole('heading', { level: 2, name: '4 курса' })).toBeVisible()
    await expect(tabs.getByRole('link')).toHaveText([
      'Всички',
      'За ученици',
      'За възрастни',
      'С ваучер',
      'Онлайн',
    ])
    await expect(tabs.getByRole('link', { name: 'Всички' })).toHaveAttribute('aria-current', 'true')
    await expect(languages.getByRole('link')).toHaveText([
      'Всички езици',
      'Английски',
      'Немски',
      'Български',
    ])

    await tabs.getByRole('link', { name: 'За възрастни' }).click()
    await expect(page).toHaveURL(/\?auditoria=vazrastni$/)
    await expect(page.getByRole('heading', { level: 2, name: '2 курса' })).toBeVisible()
    // Bulgarian has no course for adults here: its chip isn't offered.
    await expect(languages.getByRole('link', { name: 'Български' })).toHaveCount(0)

    await languages.getByRole('link', { name: 'Немски' }).click()
    await expect(page).toHaveURL(/\?auditoria=vazrastni&ezik=nemski$/)
    await expect(results(page)).toHaveCount(1)
    await expect(results(page)).toContainText('Тестов немски A1')
    await expect(languages.getByRole('link', { name: 'Немски' })).toHaveAttribute(
      'aria-current',
      'true',
    )

    await page.goBack()
    await expect(page).toHaveURL(/\?auditoria=vazrastni$/)
    await expect(results(page)).toHaveCount(2)
  })

  test('the sort goes into the address and keeps the view', async ({ page }) => {
    await page.goto(`${devRoutes.listingLanguages}?auditoria=uchenitsi`)
    await expect(results(page).first()).toContainText('Тестов английски за ученици')

    await page.getByRole('combobox', { name: 'Сортиране:' }).selectOption('най-ниска цена')
    await expect(page).toHaveURL(/\?auditoria=uchenitsi&sortirane=tsena$/)
    await expect(results(page)).toHaveCount(2)
    // The tabs keep the order as they change the view.
    await expect(
      page
        .getByRole('navigation', { name: 'Курсове по вид' })
        .getByRole('link', { name: 'Всички' }),
    ).toHaveAttribute('href', /\?sortirane=tsena$/)
  })

  test('the hero’s «Курсове с ваучер» opens that tab at the results', async ({ page }) => {
    await page.goto(devRoutes.listingLanguages)
    await page.getByRole('link', { name: 'Курсове с ваучер' }).click()
    await expect(page).toHaveURL(/\?finansirane=vaucher#kursove$/)
    await expect(results(page)).toHaveCount(1)
    await expect(page.locator('#kursove')).toBeInViewport()
  })

  test('«Изпити и сертификати» is a tab only from its own link', async ({ page }) => {
    await page.goto(`${devRoutes.listingLanguages}?kategoria=izpiti-i-sertifikati`)
    const tabs = page.getByRole('navigation', { name: 'Курсове по вид' })
    await expect(tabs.getByRole('link', { name: 'Изпити и сертификати' })).toHaveAttribute(
      'aria-current',
      'true',
    )
    await expect(results(page)).toHaveCount(1)
    await tabs.getByRole('link', { name: 'Всички' }).click()
    await expect(tabs.getByRole('link', { name: 'Изпити и сертификати' })).toHaveCount(0)
  })

  test('an open view with nothing in it says so and leads back', async ({ page }) => {
    await page.goto(`${devRoutes.listingLanguages}?format=onlayn&ezik=nemski`)
    await expect(page.getByText('Няма курсове в този изглед.')).toBeVisible()
    await page.getByRole('link', { name: 'Виж всички курсове' }).click()
    await expect(results(page)).toHaveCount(4)
  })
})

test.describe('«Езици» without scripts (dev page)', () => {
  test.use({ javaScriptEnabled: false })

  test('the tabs are links and the sort a form with a button', async ({ page }) => {
    await page.goto(devRoutes.listingLanguages)
    await page
      .getByRole('navigation', { name: 'Курсове по вид' })
      .getByRole('link', { name: 'Онлайн' })
      .click()
    await expect(page).toHaveURL(/\?format=onlayn$/)
    await expect(page.locator('#kursove').getByRole('article')).toHaveCount(1)

    await page.goto(`${devRoutes.listingLanguages}?auditoria=uchenitsi`)
    await page.getByRole('combobox', { name: 'Сортиране:' }).selectOption('най-ниска цена')
    await page.getByRole('button', { name: 'Подреди' }).click()
    await expect(page).toHaveURL(/\?auditoria=uchenitsi&sortirane=tsena$/)
  })
})

test.describe('«Професии» with courses (dev page)', () => {
  test.use({ viewport: { width: 1440, height: 900 } })

  test('a profession’s course shows its degree, its hours and «по проект», and enrols', async ({
    page,
  }) => {
    await page.goto(devRoutes.listingProfessions)
    const card = page
      .locator('#kursove')
      .getByRole('article')
      .filter({ hasText: 'Тестов курс по част от професия А' })

    await expect(card).toContainText('IIСтепен')
    await expect(card).toContainText(`150 учебни часа · ${currentYear()} г.`)
    await expect(card).toContainText('Безплатно')
    await expect(card.getByText('по проект', { exact: true })).toBeVisible()
    await expect(card).toContainText('Запиши се')
    await expect(card.getByText('Няма насрочена дата')).toHaveCount(0)
  })

  test('the tabs and the directions narrow the list; fewer than four end with the note', async ({
    page,
  }) => {
    await page.goto(devRoutes.listingProfessions)
    const section = page.locator('#kursove')
    const tabs = page.getByRole('navigation', { name: 'Курсове по вид' })
    const directions = page.getByRole('navigation', { name: 'Курсове по направление' })

    await expect(tabs.getByRole('link')).toHaveText([
      'Всички',
      'Безплатни',
      'Цяла професия',
      'Част от професия',
    ])
    await expect(directions.getByRole('link')).toHaveText([
      'Всички направления',
      'Тестово направление А',
      'Тестово направление Б',
    ])
    await expect(section.getByRole('article')).toHaveCount(2)
    await expect(section.getByText('Не намирате своята професия?')).toBeVisible()

    await tabs.getByRole('link', { name: 'Цяла професия' }).click()
    await expect(page).toHaveURL(/\?vid=tsyala-profesia$/)
    await expect(section.getByRole('article')).toHaveCount(1)
    await expect(directions.getByRole('link', { name: 'Тестово направление А' })).toHaveCount(0)

    await directions.getByRole('link', { name: 'Тестово направление Б' }).click()
    await expect(page).toHaveURL(/\?vid=tsyala-profesia&napravlenie=992$/)
    await expect(section.getByRole('article')).toContainText('Тестов курс по цялата професия Б')
  })

  test('the note fills the rest of the row beside the cards', async ({ page }) => {
    await page.goto(devRoutes.listingProfessions)
    const section = page.locator('#kursove')
    const cards = await section
      .getByRole('article')
      .evaluateAll((nodes) => nodes.map((node) => node.getBoundingClientRect().toJSON()))
    const note = await section
      .getByRole('listitem')
      .filter({ hasText: 'Не намирате своята професия?' })
      .boundingBox()
    const grid = await section.getByRole('list').boundingBox()

    expect(note!.y).toBeCloseTo(cards[0].y, 0)
    expect(note!.x).toBeGreaterThan(cards[1].x + cards[1].width)
    expect(note!.x + note!.width).toBeCloseTo(grid!.x + grid!.width, 0)
  })
})

// The voucher island under the results while «С ваучер» is the view (Trello #65): the same one as
// on «Обучение с ваучери», there only then. The seeded database has no courses, so the view is
// its empty state, and the island still follows it.
test.describe('«Езици» filtered to «С ваучер»', () => {
  const island = (page: import('@playwright/test').Page) =>
    page.locator('section', {
      has: page.getByRole('heading', { name: 'Как да кандидатствате за безплатен ваучер' }),
    })

  test('has the voucher island under the results, and no other view has it', async ({ page }) => {
    await page.goto(routes.courses())
    await expect(island(page)).toHaveCount(0)
    await page.goto(routes.courses({ tab: 'adults' }))
    await expect(island(page)).toHaveCount(0)

    await page.goto(routes.courses({ tab: 'voucher' }))
    await expect(island(page)).toBeVisible()
    await expect(island(page).getByRole('listitem')).toHaveCount(5)
    await expect(island(page).getByRole('link', { name: 'Обучение с ваучери' })).toHaveAttribute(
      'href',
      'https://www.az.government.bg/bg/',
    )
    // Under the results, over the inquiry band.
    const results = (await page.locator('#kursove').boundingBox())!
    const box = (await island(page).boundingBox())!
    expect(box.y).toBeGreaterThanOrEqual(results.y + results.height - 1)

    // The same text as on the vouchers page: one island, read from there.
    const here = await island(page).innerText()
    await page.goto(routes.vouchers())
    expect(await island(page).innerText()).toBe(here)
  })
})
