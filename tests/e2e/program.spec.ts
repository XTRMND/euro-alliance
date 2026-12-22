import { expect, test } from '@playwright/test'
import { anchors, routes } from '@/lib/routes'
import { levelTests } from '@/seed/level-tests'

// The language program template (PR 12) with the seeded English pages. The seeded database has
// no courses, so «Предстоящи курсове» shows its empty state (Trello #50) and the hero's first
// button goes to the listing.

const adults = routes.languageProgram('english', 'adults')
const students = routes.languageProgram('english', 'students')

test.describe('English for adults', () => {
  test.use({ viewport: { width: 1440, height: 900 } })

  test('the breadcrumb and the audience tabs link to their pages', async ({ page }) => {
    await page.goto(adults)

    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Английски език')
    const crumbs = page.getByRole('navigation', { name: 'Навигационен път' })
    await expect(crumbs.getByRole('link', { name: 'Езици' })).toHaveAttribute(
      'href',
      routes.courses(),
    )

    const tabs = page.getByRole('navigation', { name: 'Аудитория' })
    await expect(tabs.getByRole('link', { name: 'За възрастни' })).toHaveAttribute(
      'aria-current',
      'page',
    )
    await tabs.getByRole('link', { name: 'За ученици' }).click()
    await expect(page).toHaveURL(students)
    await expect(tabs.getByRole('link', { name: 'За ученици' })).toHaveAttribute(
      'aria-current',
      'page',
    )
  })

  test('the hero buttons go to the courses and the level test', async ({ page }) => {
    await page.goto(adults)

    // No course is happening: the section stays, with the empty state in place of the cards.
    const upcoming = page.locator('#predstoyashti-kursove')
    await expect(upcoming.getByRole('heading', { level: 2 })).toBeVisible()
    await expect(
      upcoming.getByRole('heading', { name: 'В момента няма предстоящи курсове' }),
    ).toBeVisible()
    // «Уведоми ме» is the form itself, for this programme (Trello #55; notify.spec.ts).
    await expect(upcoming.getByRole('button', { name: 'Уведоми ме' })).toBeVisible()
    await expect(upcoming.locator('input[name="target"]')).toHaveValue(/^program:\d+$/)
    await expect(upcoming.getByRole('link', { name: 'Запитване', exact: true })).toHaveAttribute(
      'href',
      /^\/contact-us/,
    )
    // Without a course of its own, to «Езикови курсове», which lists the languages (v0.99.0).
    await expect(page.getByRole('link', { name: 'Виж предстоящите курсове' })).toHaveAttribute(
      'href',
      routes.courses(),
    )
    // The free test's ticket is on this page: the hero's and the FAQ's links lead to it, in the
    // page (v0.99.0), where they opened the wizard's «Тест за ниво».
    const hero = page.getByRole('link', { name: 'Направи входния тест' })
    await expect(hero).toHaveAttribute('href', `#${anchors.levelTest}`)
    await expect(
      page.getByRole('link', { name: 'безплатния входен тест', exact: true }),
    ).toHaveAttribute('href', `#${anchors.levelTest}`)
    await hero.click()
    await expect(page.locator(`#${anchors.levelTest}`)).toBeInViewport()
  })

  test('shows the textbook systems and the certificates under their anchor', async ({ page }) => {
    await page.goto(`${adults}#${anchors.certificates}`)

    for (const name of ['New Total English', 'SpeakOut']) {
      await expect(page.getByRole('heading', { name, level: 3 })).toBeVisible()
    }
    const certificates = page.locator(`#${anchors.certificates}`)
    await expect(certificates).toBeInViewport()
    await expect(certificates.getByText('IELTS', { exact: true })).toBeVisible()
  })

  test('the free level test’s ticket takes the systems’ text link’s place (Trello #81)', async ({
    page,
  }) => {
    await page.goto(`${adults}#${anchors.levelTest}`)
    const ticket = page.locator(`#${anchors.levelTest}`)
    await expect(ticket).toBeInViewport()
    // In the systems section, after the cards.
    const systems = page.getByRole('region', { name: 'Учебни системи и нива' })
    await expect(systems.locator(`#${anchors.levelTest}`)).toHaveCount(1)
    await expect(systems.getByRole('link', { name: 'Направи безплатния входен тест' })).toHaveCount(
      0,
    )

    await expect(ticket.getByText('Безплатно', { exact: true })).toBeVisible()
    await expect(ticket).toContainText('Тест за входно ниво · за възрастни')
    await expect(
      ticket.getByRole('heading', {
        level: 3,
        name: 'Безплатно тестване и определяне на входно ниво',
      }),
    ).toBeVisible()
    await expect(ticket).toContainText('Английски език · нива от A1 до B2 · онлайн')
    await expect(ticket).toContainText('Отваря се в Google Формуляри')
    await expect(ticket.getByText('100', { exact: true })).toBeVisible()
    await expect(ticket.getByText('въпроса', { exact: true })).toBeVisible()

    const button = ticket.getByRole('link', {
      name: 'Започнете теста (отваря се в нов прозорец)',
    })
    await expect(button).toHaveAttribute('href', levelTests.english.formUrl)
    await expect(button).toHaveAttribute('target', '_blank')
    await expect(button).toHaveAttribute('rel', 'noopener noreferrer')
  })

  test('the level test’s ticket is the stub on top on a phone, side by side from 768px', async ({
    browser,
  }) => {
    for (const width of [390, 768, 1024]) {
      // Still: no landing motion while the boxes are read.
      const page = await browser.newPage({
        viewport: { width, height: 900 },
        reducedMotion: 'reduce',
      })
      await page.goto(adults)
      const ticket = page.locator(`#${anchors.levelTest}`)
      await ticket.scrollIntoViewIfNeeded()
      // All boxes in one read, relative to the ticket, so a scroll between them can't skew them.
      const boxes = await ticket.evaluate((element) => {
        const origin = element.getBoundingClientRect()
        const at = (selector: string) => {
          const r = element.querySelector(selector)!.getBoundingClientRect()
          return { x: r.x - origin.x, y: r.y - origin.y, width: r.width, height: r.height }
        }
        return {
          ticket: { width: origin.width },
          sticker: at('img'),
          title: at('h3'),
          button: at('a'),
          overflow: document.documentElement.scrollWidth > window.innerWidth,
        }
      })
      if (width < 768) {
        expect(boxes.sticker.y + boxes.sticker.height).toBeLessThan(boxes.title.y)
        // The button the full width of the text column (24px each side).
        expect(Math.abs(boxes.button.width - (boxes.ticket.width - 48))).toBeLessThan(2)
      } else {
        expect(boxes.sticker.x + boxes.sticker.width).toBeLessThan(boxes.title.x)
      }
      expect(boxes.overflow).toBe(false)
      await page.close()
    }
  })

  test('the students’ page has no ticket: its systems keep their text link', async ({ page }) => {
    await page.goto(students)
    const systems = page.getByRole('region', { name: 'Учебни системи и нива' })
    await expect(
      systems.getByRole('link', { name: 'Направи безплатния входен тест' }),
    ).toBeVisible()
    await expect(page.locator(`#${anchors.levelTest}`)).toHaveCount(0)
    await expect(page.getByText('Тест за входно ниво · за възрастни')).toHaveCount(0)
    // Without the ticket the FAQ's link still opens the wizard's «Тест за ниво».
    await expect(
      page.getByRole('link', { name: 'безплатния входен тест', exact: true }),
    ).toHaveAttribute('href', routes.contact('test-za-nivo'))
  })

  test('the FAQ starts with the first answer open and toggles each one', async ({ page }) => {
    await page.goto(adults)
    const first = page.getByRole('button', { name: 'Как да разбера нивото си?' })
    const second = page.getByRole('button', {
      name: 'Мога ли да платя с ваучер от Агенцията по заетостта?',
    })
    const answer = async (button: typeof first) =>
      page.locator(`[id="${await button.getAttribute('aria-controls')}"]`)

    await expect(first).toHaveAttribute('aria-expanded', 'true')
    await expect(await answer(first)).toBeVisible()
    await expect(second).toHaveAttribute('aria-expanded', 'false')
    await expect(await answer(second)).toBeHidden()

    await second.click()
    await expect(second).toHaveAttribute('aria-expanded', 'true')
    await expect(await answer(second)).toBeVisible()

    await first.click()
    await expect(await answer(first)).toBeHidden()
  })
})

test.describe('vouchers', () => {
  test.use({ viewport: { width: 1440, height: 900 } })

  test('the hero buttons go to the voucher inquiry and to how to apply', async ({ page }) => {
    await page.goto(routes.vouchers())

    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Обучение с ваучери')
    await expect(page.getByRole('link', { name: 'Съгласувайте обучението' })).toHaveAttribute(
      'href',
      routes.contact('vaucheri'),
    )
    await page.getByRole('link', { name: 'Как да кандидатствате' }).click()
    const apply = page.locator('#kak-da-kandidatstvate')
    await expect(apply).toBeInViewport()
    await expect(
      apply.getByRole('heading', { name: 'Как да кандидатствате за безплатен ваучер' }),
    ).toBeVisible()
  })

  // The island of «Компютърно обучение» (915:6486, Trello #60): the same component, the same text.
  test('how to apply is the voucher island: the old site’s note and five steps in a window', async ({
    page,
  }) => {
    await page.goto(routes.vouchers())
    const apply = page.locator('#kak-da-kandidatstvate')

    await expect(apply.getByText('Внимание!')).toBeVisible()
    await expect(
      apply.getByText(
        'ЕВРО-АЛИАНС ООД има сключено споразумение с Агенция по заетостта за обучения с ваучери.',
      ),
    ).toBeVisible()
    await expect(apply.getByRole('link', { name: '0886 601 108' })).toHaveAttribute(
      'href',
      'tel:+359886601108',
    )
    await expect(apply.getByRole('link', { name: 'office@euro-alliance.net' })).toHaveAttribute(
      'href',
      'mailto:office@euro-alliance.net',
    )
    await expect(apply.getByRole('listitem')).toHaveText([
      /На страницата на Агенцията натиснете на „Заяви ваучер за обучение тук!“$/,
      /Следвайте указанията във формуляра за кандидатстване$/,
      /За доставчик на обучение изберете ЕВРО-АЛИАНС ООД$/,
      /Попълнете изискуемите полета и подайте електронно заявлението$/,
      /В срока определен от Агенция по заетостта ще получите одобрение или отказ за издаването на ваучер\.$/,
    ])
    const button = apply.getByRole('link', { name: 'Обучение с ваучери' })
    await expect(button).toHaveAttribute('href', 'https://www.az.government.bg/bg/')
    await expect(button).toHaveAttribute('target', '_blank')
    await expect(apply.getByText('az.government.bg', { exact: true })).toBeVisible()
    await expect(apply.getByRole('link', { name: 'Свържете се' })).toHaveCount(0)
    // On paper, and the last section before the navy inquiry band.
    expect(await apply.evaluate((node) => getComputedStyle(node).backgroundColor)).not.toBe(
      'rgb(24, 49, 105)',
    )

    // The same island as on the computer courses' page, text for text.
    const here = await apply.innerText()
    await page.goto(routes.computerCourses())
    const there = await page
      .locator('section', {
        has: page.getByRole('heading', { name: 'Как да кандидатствате за безплатен ваучер' }),
      })
      .innerText()
    expect(there).toBe(here)
  })

  test('shows the approved programmes, and the empty state without courses', async ({ page }) => {
    await page.goto(routes.vouchers())

    // English only while no computer course is planned (the client, 11.12.2026; v0.80.1).
    await expect(
      page.getByRole('heading', { name: 'Многоезикова компетентност', level: 3 }),
    ).toBeVisible()
    await expect(page.getByRole('heading', { name: 'Цифрова компетентност' })).toHaveCount(0)
    const upcoming = page.locator('#predstoyashti-kursove')
    await expect(
      upcoming.getByRole('heading', { name: 'В момента няма предстоящи курсове' }),
    ).toBeVisible()
    // «Уведоми ме» is the form itself, for this programme (Trello #55; notify.spec.ts).
    await expect(upcoming.getByRole('button', { name: 'Уведоми ме' })).toBeVisible()
    await expect(upcoming.locator('input[name="target"]')).toHaveValue(/^program:\d+$/)
  })

  test('Translations has no courses section', async ({ page }) => {
    await page.goto(routes.translations())
    await expect(page.locator('#predstoyashti-kursove')).toHaveCount(0)
  })
})

test.describe('a profession’s page', () => {
  test.use({ viewport: { width: 1440, height: 900 } })

  const slug = 'agroekologia-i-rastitelna-zashtita'

  // Trello #49: the layout of «За професията» is told by the page, so the reveal's hidden marker
  // can't confuse it: a pair sits side by side, and one part alone is centred, never left in the
  // first column with the other half empty. (Which of the two this database has depends on its
  // seed.)
  test('lays «За професията» out by what it holds', async ({ page }) => {
    await page.goto(routes.profession(slug))
    const about = page.locator('section[data-layout]')
    const parts = about.locator('> :not([hidden])')
    const count = await parts.count()
    expect(count).toBeGreaterThanOrEqual(1)
    const layout = await about.getAttribute('data-layout')
    if (count === 2) {
      expect(layout).toBe('pair')
      const [first, second] = await Promise.all([
        parts.nth(0).boundingBox(),
        parts.nth(1).boundingBox(),
      ])
      expect(second!.x).toBeGreaterThan(first!.x + first!.width - 1)
    } else {
      expect(layout).toMatch(/^(notebook|brochure)$/)
      const [section, part] = await Promise.all([about.boundingBox(), parts.first().boundingBox()])
      const centre = (box: { x: number; width: number }) => box.x + box.width / 2
      expect(Math.abs(centre(part!) - centre(section!))).toBeLessThan(2)
    }
  })

  // The user, 09.12.2026: clicking the brochure's cover opens the PDF, as «Отвори» does.
  test('the brochure’s cover opens the PDF', async ({ page }) => {
    await page.goto(routes.profession(slug))
    const brochure = page.locator('section[aria-labelledby="brochure-title"]')
    test.skip((await brochure.count()) === 0, 'This database’s profession has no brochure.')
    const open = brochure.getByRole('link', { name: /Отвори/ })
    const cover = brochure.locator('a[aria-hidden="true"]')
    await expect(cover).toHaveAttribute('href', (await open.getAttribute('href'))!)
    await expect(cover).toHaveAttribute('target', '_blank')
    await expect(cover).toHaveAttribute('tabindex', '-1')
  })

  test('has the profession’s facts and a tab per degree', async ({ page }) => {
    await page.goto(routes.profession(slug))

    await expect(page.getByRole('heading', { level: 1 })).toHaveText(
      'Агроекология и растителна защита',
    )
    await expect(
      page.getByText('081 Селско стопанство · Код 081105 · II и III степен'),
    ).toBeVisible()
    const crumbs = page.getByRole('navigation', { name: 'Навигационен път' })
    await expect(crumbs.getByRole('link', { name: 'Професионално обучение' })).toHaveAttribute(
      'href',
      routes.professions(),
    )

    const tabs = page.getByRole('navigation', { name: 'Степен' })
    await expect(tabs.getByRole('link', { name: 'II степен', exact: true })).toHaveAttribute(
      'aria-current',
      'page',
    )
    await expect(page.getByText('Втора степен на професионална квалификация.')).toBeVisible()
    // Who can take part is the degree's own: II степен has Figma's four conditions.
    await expect(page.getByRole('heading', { name: 'Кой може да участва' })).toBeVisible()
    // A course's «Кой може да участва» and «N условия за участие» land on this section.
    await expect(
      page.locator(`#${anchors.professionJoin}`).getByRole('heading', {
        name: 'Кой може да участва',
      }),
    ).toBeVisible()

    await tabs.getByRole('link', { name: 'III степен' }).click()
    await expect(page).toHaveURL(routes.profession(slug, 'III'))
    await expect(tabs.getByRole('link', { name: 'III степен' })).toHaveAttribute(
      'aria-current',
      'page',
    )
    await expect(page.getByText('Трета степен на професионална квалификация.')).toBeVisible()
    await expect(page.getByRole('heading', { name: 'Кой може да участва' })).toHaveCount(0)
  })

  test('without courses or exams: the notebook, the benefits and how to join', async ({ page }) => {
    await page.goto(routes.profession(slug))

    // CI's database has no courses: the courses section shows its empty state (Trello #50), and
    // there's no bubble, funding band or «Курсовете през …».
    await expect(page.getByRole('heading', { name: /^Курсове за/ })).toBeVisible()
    await expect(
      page.getByRole('heading', { name: 'В момента няма предстоящи курсове' }),
    ).toBeVisible()
    await expect(page.getByRole('link', { name: /^Курсовете през/ })).toHaveCount(0)
    await expect(page.getByRole('heading', { name: 'Обучението е безплатно' })).toHaveCount(0)
    await expect(page.getByRole('link', { name: 'Запитване за професията' })).toHaveAttribute(
      'href',
      routes.contact('kursove'),
    )

    await expect(page.getByRole('heading', { name: 'За професията' })).toBeVisible()
    await expect(page.getByRole('heading', { name: 'Какво получават завършилите' })).toBeVisible()
    await expect(page.getByRole('heading', { name: 'Стъпки за включване' })).toBeVisible()
    // No exam names the profession: the section is hidden (the card: «hidden when empty»).
    await expect(
      page.getByRole('heading', { name: 'Изпити за придобиване на квалификация' }),
    ).toHaveCount(0)
  })

  test('an old ЦПО course’s address goes to its profession’s page', async ({ request }) => {
    // The import made one course per profession at the profession's slug; merged in v0.42.0.
    const response = await request.get(routes.course(slug), { maxRedirects: 0 })
    expect(response.status()).toBe(308)
    expect(new URL(response.headers().location, 'http://localhost').pathname).toBe(
      routes.profession(slug),
    )
  })

  test('an unknown profession is the 404 page', async ({ page }) => {
    const response = await page.goto(routes.profession('test-no-such-profession'))
    expect(response?.status()).toBe(404)
  })
})

test.describe('pedagogical specialists', () => {
  test.use({ viewport: { width: 1440, height: 900 } })

  test('the hero has the old homepage’s line, the chalkboard and the count of the programmes', async ({
    page,
  }) => {
    await page.goto(routes.teachers())

    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Педагогически специалисти')
    await expect(
      page.getByText(
        'По одобрени от МОН програми за педагогически кадри с придобиване на кредити',
        { exact: true },
      ),
    ).toBeVisible()
    await expect(page.getByRole('link', { name: 'Заявете обучение' }).first()).toHaveAttribute(
      'href',
      routes.contact('drugo'),
    )
    // The bubble counts the programmes of the list.
    await expect(page.locator('#programi').getByRole('listitem')).toHaveCount(29)
    await expect(page.getByText('29програми')).toBeVisible()
    // The globe is on the board's slate, in the hero.
    const hero = page.locator('main > :first-child')
    expect(
      (
        await hero.locator('img').evaluateAll((images) => images.map((i) => i.getAttribute('src')))
      ).join(),
    ).toContain('teaching')
  })

  test('the sections come in the card’s order, without the figures, the formats’ cards or the themes', async ({
    page,
  }) => {
    await page.goto(routes.teachers())

    await expect(page.getByRole('main').getByRole('heading', { level: 2 })).toHaveText([
      'Предстоящи курсове',
      '29 одобрени програми',
      'Обучения за педагогически специалисти',
      'Списък на програмите',
      /Запитване/,
    ])
    await expect(page.getByRole('main').getByRole('heading', { level: 3 })).toHaveText([
      'В момента няма предстоящи курсове',
    ])
    for (const gone of [
      'Как протичат обученията',
      'Формати на обучение',
      'Дигитални технологии',
      'Чужди езици',
      'В учебните зали на ЕВРО-АЛИАНС.',
      'подредени по тема',
    ]) {
      await expect(page.getByText(gone)).toHaveCount(0)
    }
  })

  test('without a group the courses section is the empty state', async ({ page }) => {
    await page.goto(routes.teachers())

    const courses = page.locator('#predstoyashti-kursove')
    await expect(
      courses.getByRole('heading', { name: 'В момента няма предстоящи курсове' }),
    ).toBeVisible()
    // «Уведоми ме» is the form itself, for this programme (Trello #55; notify.spec.ts).
    await expect(courses.getByRole('button', { name: 'Уведоми ме' })).toBeVisible()
    await expect(courses.locator('input[name="target"]')).toHaveValue(/^program:\d+$/)
  })

  test('the notebook is the wide sheet with the old page’s text, and the books on its corner', async ({
    page,
  }) => {
    await page.goto(routes.teachers())

    const notebook = page.locator('article', {
      has: page.getByRole('heading', { level: 2, name: '29 одобрени програми' }),
    })
    await expect(notebook.locator('p').first()).toHaveText(
      'Програми за обучение на: учители, директори, възпитатели, психолози, логопеди, педагогически съветници.',
    )
    await expect(notebook.getByRole('listitem')).toHaveText([
      'Групово обучение: от 10 до 25 лица (според вида на програмата).',
      'Хорариум на програмите: 16, 18, 32 или 48 учебни часа.',
    ])
    // Non-breaking spaces keep «Наредба 12» and «2016 г.» together.
    await expect(
      notebook.getByText(
        'Програмите за обучение предоставят на педагогическите специалисти 1, 2 или 3 кредита. Преминалите обучение получават Удостоверение с присъдени брой кредити по Наредба\u00a012 / 01.09.2016\u00a0г.',
        { exact: true },
      ),
    ).toBeVisible()
    await expect(notebook.locator('blockquote')).toHaveText('1, 2 или 3 кредита')
    // The wide sheet (Trello #57): the ticks beside the first paragraph, level with it.
    const box = (await notebook.boundingBox())!
    expect(box.width).toBeGreaterThan(1200)
    const paragraph = (await notebook.locator('p').first().boundingBox())!
    const ticks = (await notebook.getByRole('list').boundingBox())!
    expect(ticks.x).toBeGreaterThan(paragraph.x + paragraph.width)
    expect(Math.abs(ticks.y - paragraph.y)).toBeLessThan(8)
    // One sticker, one meaning: the books here, the globe on the hero.
    const sources = async (scope: ReturnType<typeof page.locator>) =>
      scope.locator('img').evaluateAll((images) => images.map((image) => image.getAttribute('src')))
    expect((await sources(notebook)).join()).toContain('teachers')
    expect((await sources(page.locator('main > :first-child'))).join()).not.toContain('teachers')
  })

  test('the formats are chalk rows on a board, on paper, with the button and no kicker or paragraph', async ({
    page,
  }) => {
    await page.goto(routes.teachers())

    const band = page.locator('section', {
      has: page.getByRole('heading', { name: 'Обучения за педагогически специалисти' }),
    })
    await expect(band.getByRole('listitem')).toHaveText([
      /^01\s*Обучения на място$/,
      /^02\s*Изнесени обучения$/,
      /^03\s*Безплатно обучение по ОП Наука и образование за интелигентен растеж$/,
    ])
    await expect(band.getByText('Обучение с ваучери')).toHaveCount(0)
    await expect(band.locator('p')).toHaveCount(0)
    // On paper (it was a navy band), the rows white on the navy slate, as live text.
    expect(await band.evaluate((node) => getComputedStyle(node).backgroundColor)).not.toBe(
      'rgb(24, 49, 105)',
    )
    const row = band.getByRole('listitem').first().locator('span').last()
    expect(await row.evaluate((node) => getComputedStyle(node).color)).toBe('rgb(255, 255, 255)')
    await expect
      .poll(() => row.evaluate((node) => getComputedStyle(node).fontFamily))
      .toContain('Caveat')
    await expect(band.getByRole('link', { name: 'Заявете обучение' })).toHaveAttribute(
      'href',
      routes.contact('drugo'),
    )
    // The highlight is one line of its own, under «Обучения за».
    const highlight = band.getByRole('heading').locator('span')
    await expect(highlight).toHaveText('педагогически специалисти')
    for (const width of [1440, 1024, 390, 360]) {
      await page.setViewportSize({ width, height: 900 })
      const { lines, below } = await band.getByRole('heading').evaluate((heading) => {
        const span = heading.querySelector('span')!
        const lineHeight = parseFloat(getComputedStyle(heading).lineHeight)
        return {
          lines: Math.round(span.offsetHeight / lineHeight),
          below:
            span.getBoundingClientRect().top > heading.getBoundingClientRect().top + lineHeight / 2,
        }
      })
      expect(lines, `the highlight at ${width}px`).toBe(1)
      expect(below, `the highlight on its own line at ${width}px`).toBe(true)
    }
  })

  test('the button, the heading and the bubble count the programmes on the site (v0.78.0)', async ({
    page,
  }) => {
    await page.goto(routes.teachers())
    // The stored texts say «{брой}» (the seed, the migration): the page writes the list's count.
    const listed = await page.locator('#programi').getByRole('listitem').count()
    expect(listed).toBeGreaterThan(0)
    await expect(page.getByRole('link', { name: `Всички ${listed} програми` })).toBeVisible()
    await expect(
      page.getByRole('heading', { level: 2, name: `${listed} одобрени програми` }),
    ).toBeVisible()
    await expect(page.getByText(String(listed), { exact: true }).first()).toBeVisible()
    expect(await page.locator('body').innerText()).not.toContain('{брой}')
    expect(await page.title()).not.toContain('{брой}')
  })

  test('«Всички 29 програми» goes to the sheet: one list in the official order, with codes and full titles', async ({
    page,
  }) => {
    await page.goto(routes.teachers())

    await page.getByRole('link', { name: 'Всички 29 програми' }).click()
    const sheet = page.locator('#programi')
    await expect(sheet).toBeInViewport()
    await expect(sheet.getByRole('list')).toHaveCount(1)
    await expect(sheet.locator('ol')).toHaveCount(1)
    const items = sheet.getByRole('listitem')
    await expect(items).toHaveCount(29)
    // Each row is the programme's code, its title and «Запитване →» (Trello #68).
    const codes = await items.evaluateAll((nodes) =>
      nodes.map((node) => node.firstElementChild?.textContent?.replace(/^Код\s*/, '')),
    )
    expect(codes).toEqual(Array.from({ length: 29 }, (_, i) => String(38010001 + i)))
    await expect(items.getByRole('link', { name: /^Запитване за / })).toHaveCount(29)
    await expect(items.nth(6)).toContainText(
      'Усъвършенстване на умения за комуникация на английски език при участия в международни проекти',
    )
    await expect(items.nth(21)).toContainText(
      'Дигитално гражданство. Защита на личните данни и киберсигурност. Опасности за децата в мрежата. Детска престъпност, наказателна и административна отговорност на деца и родители.',
    )
    await expect(items.nth(27)).toContainText('GDPR: РЕГЛАМЕНТ (ЕС) 2016/679.')
    // Two columns: 01–15 and 16–29.
    const lefts = await items.evaluateAll((nodes) =>
      nodes.map((node) => Math.round(node.getBoundingClientRect().left)),
    )
    expect(new Set(lefts).size).toBe(2)
    expect(lefts.filter((left) => left === lefts[0])).toHaveLength(15)
    expect(lefts.slice(0, 15).every((left) => left === lefts[0])).toBe(true)
  })

  test('a programme’s «Запитване →» opens «Друго» with the programme as the subject', async ({
    page,
  }) => {
    await page.goto(routes.teachers())

    const inquire = page
      .locator('#programi')
      .getByRole('link', { name: 'Запитване за Работа в екип и екипна ефективност' })
    await expect(inquire).toHaveAttribute('href', routes.inquireProgramme('38010003'))
    await inquire.click()
    await expect(page).toHaveURL(routes.inquireProgramme('38010003'))
    await expect(page.getByRole('textbox', { name: /Тема/ })).toHaveValue(
      'Работа в екип и екипна ефективност (38010003)',
    )
  })

  test('on a phone the list is one column and nothing overflows', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 })
    await page.goto(routes.teachers())

    const lefts = await page
      .locator('#programi')
      .getByRole('listitem')
      .evaluateAll((nodes) => nodes.map((node) => Math.round(node.getBoundingClientRect().left)))
    expect(new Set(lefts).size).toBe(1)
    // The code goes under the title.
    const first = page.locator('#programi').getByRole('listitem').first()
    const title = (await first
      .getByText('Техники при работа с интерактивна бяла дъска', { exact: true })
      .boundingBox())!
    const code = (await first.getByText('Код 38010001').filter({ visible: true }).boundingBox())!
    expect(code.y).toBeGreaterThan(title.y + title.height - 1)
    for (const width of [1024, 768, 390, 360]) {
      await page.setViewportSize({ width, height: 900 })
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth),
        `no overflow at ${width}px`,
      ).toBeLessThanOrEqual(0)
    }
  })
})

// «Обучение за земеделци» has no page of its own (Trello #62): its address, and the old site's,
// lead to the farmers' profession, where their courses are.
test.describe('farmers', () => {
  test('the programme’s address leads to the profession’s page for good', async ({
    page,
    request,
  }) => {
    const target = routes.farmersProfession()
    const first = await request.get(routes.farmers(), { maxRedirects: 0 })
    expect(first.status()).toBe(308)
    expect(first.headers().location).toBe(target)

    // The old site's address: its case is fixed first, then the same way.
    await page.goto('/Professional-Education/Training-for-farmers')
    await expect(page).toHaveURL(target)
    await expect(page.getByRole('heading', { level: 1 })).toContainText(
      'Агроекология и растителна защита',
    )
  })

  test('the homepage’s card and the header’s link go to the profession’s page', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1440, height: 900 })
    await page.goto(routes.home())
    const hrefs = await page
      .getByRole('link', { name: /земеделци|Земеделски производители/ })
      .evaluateAll((links) => links.map((link) => link.getAttribute('href')))
    expect(hrefs.length).toBeGreaterThan(0)
    for (const href of hrefs) expect(href).toBe(routes.farmersProfession())
  })
})

// «Компютърно обучение» v2 (Trello #56; 895:1320), every text the old site's. The seeded database
// has no courses, so «Предстоящи курсове» is the empty state under the programme's lead.
test.describe('computer courses', () => {
  test.use({ viewport: { width: 1440, height: 900 } })

  test('the hero is the old site’s heading, with the windows and the programmes’ count', async ({
    page,
  }) => {
    await page.goto(routes.computerCourses())

    await expect(page.getByRole('heading', { level: 1 })).toHaveText(
      'Компютърно обучение за възрастни',
    )
    const crumbs = page.getByRole('navigation', { name: 'Навигационен път' })
    await expect(crumbs).toContainText('Компютърно обучение')
    await expect(
      page.getByText('Професионални компютърни курсове и индивидуално обучение', { exact: true }),
    ).toBeVisible()
    await expect(page.getByRole('link', { name: 'Запишете се' })).toBeVisible()
    // The bubble still counts the programmes kept in the CMS; the page no longer lists them, so
    // the button that led to the list is gone with it.
    await expect(page.getByText('8програми')).toBeVisible()
    await expect(page.locator('#programi')).toHaveCount(0)
    await expect(page.getByRole('link', { name: 'Програмите' })).toHaveCount(0)
    await expect(page.locator('[data-tone="sand"]')).toBeVisible()
    await expect(page.locator('[data-tone="navy"]').first()).toBeVisible()
  })

  test('the sections come in the card’s order, without the shelf', async ({ page }) => {
    await page.goto(routes.computerCourses())

    await expect(page.getByRole('main').getByRole('heading', { level: 2 })).toHaveText([
      'Предстоящи курсове',
      'Компютърно обучение',
      'Как да кандидатствате за безплатен ваучер',
      /Запитване/,
    ])
    for (const gone of [
      'Как протичат курсовете',
      'Безплатно с ваучер',
      'Офис програми',
      'Програми по информационни технологии',
      'Текстообработка',
    ]) {
      await expect(page.getByText(gone)).toHaveCount(0)
    }
  })

  test('without courses the section stays, with its lead and the empty state', async ({ page }) => {
    await page.goto(routes.computerCourses())

    const courses = page.locator('#predstoyashti-kursove')
    await expect(
      courses.getByText('Обучение с ваучери по програма на Агенция по заетостта.'),
    ).toBeVisible()
    await expect(
      courses.getByRole('heading', { name: 'В момента няма предстоящи курсове' }),
    ).toBeVisible()
    // «Уведоми ме» is the form itself, for this programme (Trello #55; notify.spec.ts).
    await expect(courses.getByRole('button', { name: 'Уведоми ме' })).toBeVisible()
    await expect(courses.locator('input[name="target"]')).toHaveValue(/^program:\d+$/)
  })

  test('the notebook is the wide sheet: the text left, the ticks right, level with it', async ({
    page,
  }) => {
    await page.goto(routes.computerCourses())

    const notebook = page.locator('article', {
      has: page.getByRole('heading', { level: 2, name: 'Компютърно обучение' }),
    })
    await expect(notebook.getByRole('listitem')).toHaveText([
      'Групите в присъствената и смесена форма са с 8 до 12 лица.',
      'Дистанционни компютърни обучения с Google Classroom.',
    ])
    await expect(notebook.locator('blockquote')).toHaveText('компютърна техника за всеки')
    const box = (await notebook.boundingBox())!
    expect(box.width).toBeGreaterThan(1200)
    const paragraph = (await notebook.getByText('Курсове от малки групи').boundingBox())!
    const ticks = (await notebook.getByRole('list').boundingBox())!
    expect(ticks.x).toBeGreaterThan(paragraph.x + paragraph.width)
    expect(Math.abs(ticks.y - paragraph.y)).toBeLessThan(8)

    // The handwritten note under the left text.
    const note = (await notebook.locator('blockquote').boundingBox())!
    expect(note.x).toBeLessThan(ticks.x)
    expect(note.y).toBeGreaterThan(paragraph.y + paragraph.height)
    expect(note.y - (paragraph.y + paragraph.height)).toBeLessThan(48)

    // Below 1024px it is the one-column sheet (Trello #69): the parts stack, the note last, no
    // sticker on the corner.
    await page.setViewportSize({ width: 768, height: 900 })
    const stacked = (await notebook.getByRole('list').boundingBox())!
    const below = (await notebook.locator('blockquote').boundingBox())!
    expect(below.y).toBeGreaterThan(stacked.y + stacked.height)
    await expect(notebook.locator('img')).toBeHidden()
  })

  test('the voucher steps are in a window on paper, and the button opens the Agency’s site', async ({
    page,
  }) => {
    await page.goto(routes.computerCourses())

    const section = page.locator('section', {
      has: page.getByRole('heading', { name: 'Как да кандидатствате за безплатен ваучер' }),
    })
    await expect(section.getByText('Обучение с ваучери', { exact: true }).first()).toBeVisible()
    await expect(section.getByRole('listitem')).toHaveCount(5)
    await expect(section.getByRole('listitem').first()).toContainText(
      'На страницата на Агенцията натиснете на „Заяви ваучер за обучение тук!“',
    )
    await expect(section.getByText('Внимание!')).toBeVisible()
    await expect(section.getByRole('link', { name: '0886 601 108' })).toHaveAttribute(
      'href',
      'tel:+359886601108',
    )
    await expect(section.getByRole('link', { name: 'office@euro-alliance.net' })).toHaveAttribute(
      'href',
      'mailto:office@euro-alliance.net',
    )
    const button = section.getByRole('link', { name: 'Обучение с ваучери' })
    await expect(button).toHaveAttribute('href', 'https://www.az.government.bg/bg/')
    await expect(button).toHaveAttribute('target', '_blank')
    // The window's address bar names the site the button leads to.
    await expect(section.getByText('az.government.bg', { exact: true })).toBeVisible()
    // On paper: no navy section sits next to the navy inquiry band.
    expect(await section.evaluate((node) => getComputedStyle(node).backgroundColor)).not.toBe(
      'rgb(24, 49, 105)',
    )
  })

  test('nothing overflows at the audit widths', async ({ page }) => {
    await page.goto(routes.computerCourses())

    for (const width of [1024, 768, 390, 360]) {
      await page.setViewportSize({ width, height: 900 })
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth),
      ).toBeLessThanOrEqual(0)
    }
  })
})

// Trello #62: «Професионално обучение» is the one name of the parent, and a link, on every page
// under it.
test('the programme pages name their parent «Професионално обучение» and link to it', async ({
  page,
}) => {
  for (const path of [routes.teachers(), routes.computerCourses(), routes.vouchers()]) {
    await page.goto(path)
    const crumbs = page.getByRole('navigation', { name: 'Навигационен път' })
    await expect(
      crumbs.getByRole('link', { name: 'Професионално обучение' }),
      path,
    ).toHaveAttribute('href', routes.professions())
  }
  await page.goto(routes.professions())
  await expect(page.getByRole('navigation', { name: 'Навигационен път' })).toContainText(
    'Професионално обучение',
  )
  await expect(page.getByRole('heading', { level: 1 })).toContainText('Професионално обучение')
})

test('Bulgarian is one page with two tabs: БЕЛ and За чужденци', async ({ page }) => {
  await page.goto(routes.languageProgram('bulgarian', 'students'))
  const tabs = page.getByRole('navigation', { name: 'Аудитория' })
  await expect(tabs.getByRole('link')).toHaveText(['БЕЛ', 'За чужденци'])
  await expect(tabs.getByRole('link', { name: 'БЕЛ' })).toHaveAttribute('aria-current', 'page')
  await expect(page.getByRole('heading', { name: 'Изпити, за които подготвяме' })).toBeVisible()
  await tabs.getByRole('link', { name: 'За чужденци' }).click()
  await expect(page).toHaveURL(routes.languageProgram('bulgarian', 'adults'))
  await expect(page.getByRole('heading', { name: 'Научете бързо български език' })).toBeVisible()
})

test('a language or audience without a page is not found', async ({ page }) => {
  for (const path of [
    '/language-education/language-education-for-adults/klingon-language',
    '/language-education/language-education-for-companies/english-language',
    '/language-education/language-education-for-adults/russian-language',
    routes.languageProgram('german', 'adults'),
  ]) {
    const response = await page.goto(path)
    expect(response?.status(), path).toBe(404)
  }
})

test('the notebook writes by hand once the page has loaded, without a preload', async ({
  page,
}) => {
  await page.goto(routes.languageProgram('english', 'adults'))
  await expect(page.locator('link[rel="preload"][href*="Caveat"]')).toHaveCount(0)
  await expect(page.locator('html')).toHaveAttribute('data-hand-font', '')
  await expect.poll(() => page.evaluate(() => document.fonts.check('700 20px Caveat'))).toBe(true)
})
