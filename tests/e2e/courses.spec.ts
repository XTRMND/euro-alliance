import { expect, test } from '@playwright/test'
import { devRoutes, routes } from '@/lib/routes'

// «Езици» at /courses (Trello #39) and «Професионално обучение» at the professions' address (Trello
// #67). The seeded database has no courses, so the real pages show what they show without any; the
// tabs, the chips and the sort, and the professions' cards, are checked on the dev pages, which
// render the same listings with fake courses (their logic is in tests/unit/listings.test.ts).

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

test.describe('«Професионално обучение» without courses', () => {
  test.use({ viewport: { width: 1440, height: 900 } })

  test('has its hero with the number of professions, and no filters', async ({ page }) => {
    await page.goto(routes.professions())

    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Професионално обучение')
    await expect(page.getByText('20професии')).toBeVisible()
    await expect(
      page.getByText(/Курсове за цяла професия или за част от професия, .* степен\./),
    ).toBeVisible()
    await expect(page.getByRole('link', { name: 'Запитване за професия' })).toHaveAttribute(
      'href',
      routes.contact('kursove'),
    )
    await expect(page.getByRole('link', { name: 'Безплатни курсове' })).toHaveCount(0)
    await expect(page.getByRole('navigation', { name: /Курсове по/ })).toHaveCount(0)
  })

  test('only «Педагогически специалисти» is a card: no profession has a course', async ({
    page,
  }) => {
    await page.goto(routes.professions())
    const cards = page.locator('section', {
      has: page.getByRole('heading', { level: 2, name: 'Професии и програми с курсове' }),
    })
    await expect(cards.getByRole('article')).toHaveCount(1)
    const teachers = cards.getByRole('link', { name: 'Педагогически специалисти' })
    await expect(teachers).toHaveAttribute('href', routes.teachers())
    await expect(cards.getByRole('article')).toContainText('29 програми')
    await expect(cards.getByRole('article')).toContainText('Към професията →')
  })

  test('the twenty licensed professions are rows by direction, each with its inquiry', async ({
    page,
  }) => {
    await page.goto(routes.professions())
    const licensed = page.locator('section', {
      has: page.getByRole('heading', { level: 2, name: 'Лицензирани професии' }),
    })
    await expect(licensed).toContainText('по всяка от 20-те лицензирани професии')
    await expect(licensed.getByRole('heading', { level: 3 })).toHaveText([
      /^041 · Бизнес администрация$/i,
      /^073 · /,
      /^081 · /,
      /^101 · /,
      /^103 · /,
    ])
    await expect(licensed.getByRole('listitem')).toHaveCount(20)
    const row = licensed.getByRole('listitem').filter({ hasText: 'Оперативно счетоводство' })
    await expect(row).toContainText('041101')
    await expect(row).toContainText('II и III степен')
    const inquire = row.getByRole('link', { name: 'Запитване за Оперативно счетоводство' })
    await expect(inquire).toHaveAttribute('href', /\/contact-us\?tema=kursove&profesia=/)

    await inquire.click()
    await expect(page).toHaveURL(/\/contact-us\?tema=kursove&profesia=/)
    await expect(page.getByRole('heading', { name: 'Детайли за обучението' })).toBeVisible()
    // «Курс» offers this profession, chosen, and no other (the user, 17.12.2026).
    const course = page.getByRole('combobox', { name: 'Курс' })
    await expect(course.locator('option:checked')).toHaveText(
      '041101 Оперативно счетоводство (професия)',
    )
    await expect(course.locator('option', { hasText: '(професия)' })).toHaveCount(1)
    // Two degrees: «Степен» asks which.
    const degree = page.getByRole('group', { name: 'Степен' })
    await expect(degree.getByRole('radio')).toHaveCount(2)
    await degree.getByRole('radio', { name: 'III степен' }).check()
    await page.getByRole('button', { name: 'Напред' }).click()
    await expect(page.getByRole('textbox', { name: /Съобщение/ })).toHaveValue('')

    // Without the profession's link, «Курс» has no profession at all.
    await page.goto(`${routes.contact()}?tema=kursove`)
    await expect(
      page.getByRole('combobox', { name: 'Курс' }).locator('option', { hasText: '(професия)' }),
    ).toHaveCount(0)
  })

  test('the licensed list is two columns on a desktop and one on a phone', async ({ page }) => {
    for (const [width, columns] of [
      [1440, 2],
      [390, 1],
    ] as const) {
      await page.setViewportSize({ width, height: 900 })
      await page.goto(routes.professions())
      const lefts = await page
        .locator('section', { has: page.getByRole('heading', { name: 'Лицензирани професии' }) })
        .getByRole('heading', { level: 3 })
        .evaluateAll((nodes) => nodes.map((node) => Math.round(node.getBoundingClientRect().x)))
      expect(new Set(lefts).size, `${width}px`).toBe(columns)
    }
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
    // In the page: the footer links the vouchers page by the same name (v0.92.0).
    await page.getByRole('main').getByRole('link', { name: 'Курсове с ваучер' }).click()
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

test.describe('«Професионално обучение» with courses (dev page)', () => {
  test.use({ viewport: { width: 1440, height: 900 } })

  test('a profession with a course is a card that opens its page; every profession is a row', async ({
    page,
  }) => {
    await page.goto(devRoutes.listingProfessions)
    const cards = page.locator('section', {
      has: page.getByRole('heading', { level: 2, name: 'Професии и програми с курсове' }),
    })
    await expect(cards.getByRole('heading', { level: 3 })).toHaveText([
      'Тестова професия А',
      'Тестова професия Б',
      'Педагогически специалисти',
    ])
    const first = cards.getByRole('article').first()
    await expect(first).toContainText('991001 · Тестово направление А')
    await expect(first).toContainText('II степен')
    await expect(first).toContainText('1 курс')
    await expect(first.getByRole('link')).toHaveAttribute(
      'href',
      routes.profession('testova-profesia-a'),
    )

    const licensed = page.locator('section', {
      has: page.getByRole('heading', { level: 2, name: 'Лицензирани професии' }),
    })
    // The cards' professions are rows too (the client, 20.12.2026).
    const rows = licensed.getByRole('listitem')
    await expect(rows).toHaveCount(3)
    await expect(rows.filter({ hasText: 'Тестова професия А' })).toHaveCount(1)
    await expect(rows.filter({ hasText: 'Тестова професия Б' })).toHaveCount(1)
    const third = rows.filter({ hasText: 'Тестова професия В' })
    await expect(third).toContainText('II и III степен')
  })

  test('the whole card is its link', async ({ page }) => {
    await page.goto(devRoutes.listingProfessions)
    const card = page.getByRole('article').filter({ hasText: 'Тестова професия Б' })
    const box = await card.boundingBox()
    // Its foot, away from the name: the name's link covers the card.
    await card.click({ position: { x: box!.width - 20, y: box!.height - 12 } })
    await expect(page).toHaveURL(routes.profession('testova-profesia-b'))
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
