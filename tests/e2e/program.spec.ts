import { expect, test } from '@playwright/test'
import { anchors, routes, topicValues } from '@/lib/routes'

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
    await expect(
      upcoming.getByRole('link', { name: 'Уведоми ме за следващия курс' }),
    ).toHaveAttribute('href', routes.contact('kursove'))
    await expect(upcoming.getByRole('link', { name: 'Запитване', exact: true })).toHaveAttribute(
      'href',
      /^\/contact-us/,
    )
    await expect(page.getByRole('link', { name: 'Виж предстоящите курсове' })).toHaveAttribute(
      'href',
      /^\/courses\?.*ezik=angliyski/,
    )
    await expect(page.getByRole('link', { name: 'Направи входния тест' })).toHaveAttribute(
      'href',
      routes.contact('test-za-nivo'),
    )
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

  test('the callout links the phone and the email, and the steps follow it', async ({ page }) => {
    await page.goto(routes.vouchers())
    const apply = page.locator('#kak-da-kandidatstvate')

    await expect(apply.getByRole('link', { name: '0886 601 108' })).toHaveAttribute(
      'href',
      'tel:+359886601108',
    )
    await expect(apply.getByRole('link', { name: 'office@euro-alliance.net' })).toHaveAttribute(
      'href',
      'mailto:office@euro-alliance.net',
    )
    await expect(apply.getByRole('listitem')).toHaveCount(3)
  })

  test('shows the approved programmes, and the empty state without courses', async ({ page }) => {
    await page.goto(routes.vouchers())

    for (const name of ['Многоезикова компетентност', 'Цифрова компетентност']) {
      await expect(page.getByRole('heading', { name, level: 3 })).toBeVisible()
    }
    // «Уведоми ме» on the vouchers page opens the wizard on vouchers.
    const upcoming = page.locator('#predstoyashti-kursove')
    await expect(
      upcoming.getByRole('heading', { name: 'В момента няма предстоящи курсове' }),
    ).toBeVisible()
    await expect(
      upcoming.getByRole('link', { name: 'Уведоми ме за следващия курс' }),
    ).toHaveAttribute('href', routes.contact('vaucheri'))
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
    await expect(crumbs.getByRole('link', { name: 'Професии' })).toHaveAttribute(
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

  test('lists the 29 programmes by theme with their official numbers', async ({ page }) => {
    await page.goto(routes.teachers())

    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Педагогически специалисти')
    await page.getByRole('link', { name: 'Всички 29 програми' }).click()
    const list = page.locator('#programi')
    await expect(list).toBeInViewport()
    await expect(list.getByRole('heading', { level: 3 })).toHaveCount(5)
    await expect(list.getByRole('listitem')).toHaveCount(29)
    const languages = list.locator('article', {
      has: page.getByRole('heading', { name: 'Чужди езици' }),
    })
    await expect(languages.getByRole('listitem')).toHaveCount(4)
    await expect(languages.getByRole('listitem').first()).toContainText('04')
  })

  test('shows the figures with their note, and the formats', async ({ page }) => {
    await page.goto(routes.teachers())
    const figures = page.locator('section', {
      has: page.getByRole('heading', { name: 'Как протичат обученията' }),
    })

    for (const figure of ['29', '10–25', '16–48', '1–3']) {
      await expect(figures.getByText(figure, { exact: true })).toBeVisible()
    }
    await expect(figures.getByText(/удостоверение с присъдения брой кредити/)).toBeVisible()
    await expect(page.getByRole('heading', { name: 'Безплатно обучение' })).toBeVisible()
  })
})

test.describe('farmers', () => {
  test.use({ viewport: { width: 1440, height: 900 } })

  test('who can take part: the curriculum, the conditions and the documents', async ({ page }) => {
    await page.goto(routes.farmers())

    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Обучение за земеделци')
    await page.getByRole('link', { name: 'Кой може да участва' }).click()
    const part = page.locator('#uchastie')
    await expect(part).toBeInViewport()
    const card = (name: string) =>
      part.locator('article', { has: page.getByRole('heading', { name }) })
    await expect(card('Учебна програма').getByRole('listitem')).toHaveCount(7)
    await expect(card('Кой може да участва').getByRole('listitem')).toHaveCount(5)
    await expect(
      part.getByRole('heading', { name: 'Документи преди старта на обучението' }),
    ).toBeVisible()
  })

  test('the funding shows the project with its EU logos', async ({ page }) => {
    await page.goto(routes.farmers())

    const project = page.locator('article', {
      has: page.getByRole('heading', {
        name: 'Повишаване знанията на земеделски стопани чрез професионални обучения',
      }),
    })
    await expect(project).toContainText('808 140,00 лв (413 195,42 €)')
    await expect(
      project.getByRole('img', { name: /Съфинансирано от Европейския съюз/ }),
    ).toBeVisible()
  })
})

// «Компютърно обучение» on the profession page's layout (Trello #51; 258:3937 / 262:3673), every
// text the old site's. The seeded database has no courses, so «Предстоящи курсове» is the empty
// state under the programme's lead.
test.describe('computer courses', () => {
  test.use({ viewport: { width: 1440, height: 900 } })

  test('the hero is the old site’s heading, with the shelf’s count in its bubble', async ({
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
    // The bubble counts the stickers of the shelf.
    const programmes = page.locator('#programi')
    await expect(programmes.getByRole('listitem')).toHaveCount(8)
    await expect(page.getByText('8програми')).toBeVisible()
  })

  test('the sections come in the card’s order, without the old cards', async ({ page }) => {
    await page.goto(routes.computerCourses())

    await expect(page.getByRole('main').getByRole('heading', { level: 2 })).toHaveText([
      'Предстоящи курсове',
      'Компютърно обучение',
      'Как да кандидатствате за безплатен ваучер',
      'Програми по информационни технологии',
      /Запитване/,
    ])
    for (const gone of ['Как протичат курсовете', 'Безплатно с ваучер', 'Офис програми']) {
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
    await expect(
      courses.getByRole('link', { name: 'Уведоми ме за следващия курс' }),
    ).toHaveAttribute('href', routes.contact(topicValues.course))
  })

  test('the notebook holds the old page’s text, alone and centred', async ({ page }) => {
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
    expect(Math.abs(box.x + box.width / 2 - 720)).toBeLessThan(8)
  })

  test('the voucher band has the five steps, the warning’s links and the way to Vouchers', async ({
    page,
  }) => {
    await page.goto(routes.computerCourses())

    const band = page.locator('section', {
      has: page.getByRole('heading', { name: 'Как да кандидатствате за безплатен ваучер' }),
    })
    await expect(band.getByText('Обучение с ваучери', { exact: true }).first()).toBeVisible()
    await expect(band.getByRole('listitem')).toHaveCount(5)
    await expect(band.getByRole('listitem').first()).toContainText(
      'На страницата на Агенцията натиснете на „Заяви ваучер за обучение тук!“',
    )
    await expect(band.getByText('Внимание!')).toBeVisible()
    await expect(band.getByRole('link', { name: '0886 601 108' })).toHaveAttribute(
      'href',
      'tel:+359886601108',
    )
    await expect(band.getByRole('link', { name: 'office@euro-alliance.net' })).toHaveAttribute(
      'href',
      'mailto:office@euro-alliance.net',
    )
    await expect(band.getByRole('link', { name: 'Обучение с ваучери' })).toHaveAttribute(
      'href',
      routes.vouchers(),
    )
    // The band never sits next to the navy inquiry band: the shelf is between them.
    const shelf = (await page.locator('#programi').boundingBox())!
    const bandBox = (await band.boundingBox())!
    expect(shelf.y).toBeGreaterThanOrEqual(bandBox.y + bandBox.height - 1)
  })

  test('«Програмите» goes to the shelf: eight stickers in the old site’s order, in one row', async ({
    page,
  }) => {
    await page.goto(routes.computerCourses())

    await page.getByRole('link', { name: 'Програмите' }).click()
    const programmes = page.locator('#programi')
    await expect(programmes).toBeInViewport()
    const items = programmes.getByRole('listitem')
    await expect(items).toHaveText([
      /Компютри, периферия и мрежи$/,
      /Текстообработка$/,
      /Електронни таблици$/,
      /Презентации$/,
      /Интернет и e-mail клиенти$/,
      /Бази данни$/,
      /Web и графичен дизайн$/,
      /Специализиран софтуер$/,
    ])
    await expect(items.first()).toContainText('01')
    await expect(items.last()).toContainText('08')
    const tops = await items.evaluateAll((nodes) =>
      nodes.map((node) => Math.round(node.getBoundingClientRect().top)),
    )
    expect(new Set(tops).size).toBe(1)
  })

  test('on a phone the stickers are two to a row and nothing overflows', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 })
    await page.goto(routes.computerCourses())

    const items = page.locator('#programi').getByRole('listitem')
    const lefts = await items.evaluateAll((nodes) =>
      nodes.map((node) => Math.round(node.getBoundingClientRect().left)),
    )
    expect(new Set(lefts).size).toBe(2)
    for (const width of [1024, 768, 390, 360]) {
      await page.setViewportSize({ width, height: 900 })
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth),
      ).toBeLessThanOrEqual(0)
    }
  })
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
