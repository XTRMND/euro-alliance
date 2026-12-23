import { expect, test } from '@playwright/test'
import { upcomingId } from '@/lib/programs'
import { anchors, devRoutes, routes, topicValues } from '@/lib/routes'

// «Езикови курсове» at /courses (Trello #39; the languages since v0.99.0) and «Професионално
// обучение» at the professions' address (Trello #67). The seeded database has no courses, so the
// real pages show what they show without any; the cards, the tabs, the chips and the sort are
// checked on the dev pages, which render the same listings with fake courses and forms (their logic
// is in tests/unit/listings.test.ts).

test.describe('«Езикови курсове» without courses', () => {
  test('has its hero and tabs, no language cards, and every language page in rows', async ({
    page,
  }) => {
    await page.goto(routes.courses())

    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Езикови курсове')
    await expect(page.getByRole('link', { name: 'Запитване за курс' })).toHaveAttribute(
      'href',
      routes.contact('kursove'),
    )
    await expect(
      page.getByRole('navigation', { name: 'Курсове по вид' }).getByRole('link'),
    ).toHaveText(['Всички', 'За ученици', 'За възрастни'])
    await expect(page.getByRole('heading', { name: 'Езици с курсове' })).toHaveCount(0)
    await expect(page.getByRole('navigation', { name: 'Курсове по език' })).toHaveCount(0)

    // The seeded database has the English and the Bulgarian pages, for adults and for students.
    const all = page.getByRole('region', { name: 'Всички езици' })
    await expect(all.getByRole('heading', { level: 3 })).toHaveText(['За възрастни', 'За ученици'])
    await expect(all.getByRole('listitem')).toHaveCount(4)
    await expect(all.locator('a[href^="/language-education/"]')).toHaveCount(4)
    // No course has a date: every row is an inquiry (the user, 23.12.2026).
    await expect(all.getByRole('link', { name: /^Записване/ })).toHaveCount(0)
    await expect(
      all.getByRole('link', { name: 'Запитване за Английски език: За възрастни' }),
    ).toHaveAttribute('href', routes.contact(topicValues.course))
    await expect(
      all.getByRole('link', { name: 'Запитване за Български език: БЕЛ' }),
    ).toHaveAttribute('href', routes.contact(topicValues.course))
  })

  test('has the English test’s ticket, an h2 without cards above it', async ({ page }) => {
    await page.goto(routes.courses())
    const ticket = page.locator('#vhoden-test')
    await expect(ticket.getByRole('heading', { level: 2 })).toHaveText(
      'Безплатно тестване и определяне на входно ниво',
    )
    // One form in the seeded database: the ticket of one test.
    await expect(ticket.getByRole('link')).toHaveText([
      'Започнете теста (отваря се в нов прозорец)',
    ])
    await page.goto(routes.courses({ tab: 'students' }))
    await expect(page.locator('#vhoden-test')).toHaveCount(0)
  })

  test('counts the languages with a page in the hero’s bubble', async ({ page }) => {
    await page.goto(routes.courses())
    await expect(page.getByText('2езика')).toBeVisible()
  })

  test('an old view goes where it lives now; another programme’s category to that programme', async ({
    request,
  }) => {
    for (const [query, target] of [
      ['kategoria=kompyutarni-kursove', routes.computerCourses()],
      ['kategoria=profesionalno-obuchenie', routes.professions()],
      ['kategoria=obuchenie-s-vaucheri&auditoria=vazrastni', routes.vouchers()],
      ['finansirane=vaucher', routes.vouchers()],
      ['ezik=angliyski', routes.languageProgram('english', 'adults')],
      ['auditoria=uchenitsi&ezik=balgarski', routes.languageProgram('bulgarian', 'students')],
    ]) {
      const response = await request.get(`${routes.courses()}?${query}`, { maxRedirects: 0 })
      expect(response.status(), query).toBe(308)
      expect(new URL(response.headers().location, 'http://localhost').pathname).toBe(target)
    }
    // An audience, «Онлайн» and «Изпити и сертификати» stay on the listing.
    for (const query of [
      'kategoria=ezitsi&auditoria=vazrastni',
      'format=onlayn',
      'kategoria=izpiti-i-sertifikati&ezik=angliyski',
    ]) {
      const kept = await request.get(`${routes.courses()}?${query}`, { maxRedirects: 0 })
      expect(kept.status(), query).toBe(200)
    }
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
    await expect(licensed.locator(`a[href^="${routes.professions()}/"]`)).toHaveCount(20)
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

test.describe('«Езикови курсове» with courses (dev page)', () => {
  test.use({ viewport: { width: 1440, height: 900 } })

  const cards = (page: import('@playwright/test').Page) =>
    page.getByRole('region', { name: 'Езици с курсове' }).getByRole('article')

  test('a language with a course is a card that opens its page', async ({ page }) => {
    await page.goto(devRoutes.listingLanguages)
    await expect(cards(page).getByRole('heading', { level: 3 })).toHaveText([
      'Английски език',
      'Немски език',
      'Български език',
    ])
    await expect(cards(page).first()).toContainText('За възрастни · За ученици')
    await expect(cards(page).first()).toContainText('2 курса')
    await expect(cards(page).getByRole('link', { name: 'Английски език' })).toHaveAttribute(
      'href',
      routes.languageProgram('english', 'adults'),
    )
    // Bulgarian has a course for students only: its card opens БЕЛ.
    await expect(cards(page).getByRole('link', { name: 'Български език' })).toHaveAttribute(
      'href',
      routes.languageProgram('bulgarian', 'students'),
    )
    // The whole card is its link.
    const card = cards(page).nth(1)
    const box = (await card.boundingBox())!
    // Its foot, away from the name: the name's link covers the card.
    await card.click({ position: { x: box.width - 20, y: box.height - 12 } })
    await expect(page).toHaveURL(routes.languageProgram('german', 'adults'))
  })

  test('a row with a dated course says «Записване» in sand and opens its courses', async ({
    page,
  }) => {
    await page.goto(devRoutes.listingLanguages)
    const all = page.getByRole('region', { name: 'Всички езици' })
    const enrol = all.getByRole('link', { name: 'Записване за Английски език: За възрастни' })
    await expect(enrol).toHaveAttribute(
      'href',
      `${routes.languageProgram('english', 'adults')}#${upcomingId}`,
    )
    await expect(enrol).toHaveCSS('background-color', 'rgb(192, 170, 129)')
    await expect(
      all.getByRole('link', { name: 'Записване за Български език: БЕЛ' }),
    ).toHaveAttribute('href', `${routes.languageProgram('bulgarian', 'students')}#${upcomingId}`)
    // German for students and Bulgarian for foreigners have no course: an inquiry, in navy.
    const inquire = all.getByRole('link', { name: 'Запитване за Немски език: За ученици' })
    await expect(inquire).toHaveAttribute('href', routes.contact(topicValues.course))
    await expect(inquire).toHaveCSS('background-color', 'rgba(0, 0, 0, 0)')
    await expect(
      all.getByRole('link', { name: 'Запитване за Български език: За чужденци' }),
    ).toBeVisible()

    await enrol.click()
    await expect(page).toHaveURL(`${routes.languageProgram('english', 'adults')}#${upcomingId}`)
  })

  test('a tab goes into the address and narrows the cards; Back undoes it', async ({ page }) => {
    await page.goto(devRoutes.listingLanguages)
    const tabs = page.getByRole('navigation', { name: 'Курсове по вид' })
    await expect(tabs.getByRole('link', { name: 'Всички' })).toHaveAttribute('aria-current', 'true')

    await tabs.getByRole('link', { name: 'За ученици' }).click()
    await expect(page).toHaveURL(/\?auditoria=uchenitsi$/)
    await expect(cards(page).getByRole('heading')).toHaveText(['Английски език', 'Български език'])
    await expect(cards(page).getByRole('link', { name: 'Английски език' })).toHaveAttribute(
      'href',
      routes.languageProgram('english', 'students'),
    )
    // The rows are every page, whatever the tab, each «Записване» while it has a dated course.
    const all = page.getByRole('region', { name: 'Всички езици' })
    await expect(all.getByRole('listitem')).toHaveCount(6)
    await expect(all.getByRole('link', { name: /^Записване/ })).toHaveCount(4)

    await page.goBack()
    await expect(cards(page)).toHaveCount(3)
  })

  test('the free tests’ ticket has a button for each form, not on «За ученици»', async ({
    page,
  }) => {
    await page.goto(devRoutes.listingLanguages)
    const ticket = page.locator('#vhoden-test')
    // Under the cards, in their section.
    await expect(
      page.getByRole('region', { name: 'Езици с курсове' }).locator('#vhoden-test'),
    ).toHaveCount(1)
    await expect(ticket).toContainText('Английски: от A1 до B2 · Немски: от A1 до B1 · онлайн')
    for (const [name, language] of [
      ['Тест по английски (отваря се в нов прозорец)', 'english'],
      ['Тест по немски (отваря се в нов прозорец)', 'german'],
    ]) {
      const link = ticket.getByRole('link', { name })
      await expect(link).toHaveAttribute('href', `https://forms.gle/dev-test-${language}`)
      await expect(link).toHaveAttribute('target', '_blank')
      await expect(link).toHaveAttribute('rel', 'noopener noreferrer')
    }
    await expect(ticket.getByText('100', { exact: true })).toBeVisible()

    await page.goto(`${devRoutes.listingLanguages}?auditoria=uchenitsi`)
    await expect(page.locator('#vhoden-test')).toHaveCount(0)
  })

  test('the ticket’s two languages are a line each on a phone, the buttons across', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 390, height: 844 })
    await page.goto(devRoutes.listingLanguages)
    const ticket = page.locator('#vhoden-test')
    await ticket.scrollIntoViewIfNeeded()
    const boxes = await ticket.evaluate((element) => {
      const box = (node: Element) => node.getBoundingClientRect()
      const [english, german] = [...element.querySelectorAll('a')].map(box)
      const parts = [...element.querySelectorAll('p')].find((p) =>
        p.textContent?.includes('Немски:'),
      )!.children
      return {
        ticket: box(element).width,
        english: { y: english.y, width: english.width },
        german: { y: german.y, width: german.width },
        lines: [...parts].map((part) => box(part).y),
      }
    })
    expect(boxes.german.y).toBeGreaterThan(boxes.english.y)
    expect(Math.abs(boxes.english.width - (boxes.ticket - 48))).toBeLessThan(2)
    expect(boxes.lines[1]).toBeGreaterThan(boxes.lines[0])
  })

  test('the hero’s «Курсове с ваучер» opens «Обучение с ваучери»', async ({ page }) => {
    await page.goto(devRoutes.listingLanguages)
    // In the page: the footer links the vouchers page by the same name (v0.92.0).
    await expect(
      page.getByRole('main').getByRole('link', { name: 'Курсове с ваучер' }),
    ).toHaveAttribute('href', routes.vouchers())
  })

  test('«Изпити и сертификати» is the course listing, a tab only from its own link', async ({
    page,
  }) => {
    await page.goto(`${devRoutes.listingLanguages}?kategoria=izpiti-i-sertifikati`)
    const tabs = page.getByRole('navigation', { name: 'Курсове по вид' })
    await expect(tabs.getByRole('link', { name: 'Изпити и сертификати' })).toHaveAttribute(
      'aria-current',
      'true',
    )
    await expect(page.getByRole('heading', { level: 2, name: '1 курс' })).toBeVisible()
    await expect(page.locator('#kursove').getByRole('article')).toContainText(
      'Тестова подготовка за изпит',
    )
    await tabs.getByRole('link', { name: 'Всички' }).click()
    await expect(tabs.getByRole('link', { name: 'Изпити и сертификати' })).toHaveCount(0)
    await expect(cards(page)).toHaveCount(3)
  })
})

test.describe('«Езикови курсове» without scripts (dev page)', () => {
  test.use({ javaScriptEnabled: false })

  test('the tabs are links, «Изпити» too', async ({ page }) => {
    await page.goto(devRoutes.listingLanguages)
    await page
      .getByRole('navigation', { name: 'Курсове по вид' })
      .getByRole('link', { name: 'За възрастни' })
      .click()
    await expect(page).toHaveURL(/\?auditoria=vazrastni$/)
    await expect(
      page.getByRole('region', { name: 'Езици с курсове' }).getByRole('article'),
    ).toHaveCount(2)

    await page.goto(`${devRoutes.listingLanguages}?kategoria=izpiti-i-sertifikati`)
    await expect(page.locator('#kursove').getByRole('article')).toHaveCount(1)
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

    // «Записване» only with a dated course (the user, 23.12.2026): Б has a group; А's course has
    // none, so it stays an inquiry, as В without a course.
    const enrol = licensed.getByRole('link', { name: 'Записване за Тестова професия Б' })
    await expect(enrol).toHaveAttribute(
      'href',
      `${routes.profession('testova-profesia-b')}#${anchors.professionCourses}`,
    )
    await expect(enrol).toHaveCSS('background-color', 'rgb(192, 170, 129)')
    await expect(
      licensed.getByRole('link', { name: 'Запитване за Тестова професия А' }),
    ).toHaveAttribute('href', routes.inquireProfession('testova-profesia-a'))
    await expect(licensed.getByRole('link', { name: /^Записване/ })).toHaveCount(1)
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
