import AxeBuilder from '@axe-core/playwright'
import { expect, test, type Page } from '@playwright/test'
import { neededByDays, shownDay, typedDay } from '@/lib/inquiries'
import { routes } from '@/lib/routes'

// The contact page and wizard (PR 11; docs/motion.md § 9). Submissions here are obviously fake.

const wizard = (page: Page) => page.locator('form').filter({ hasText: 'Стъпка' }).first()

async function noViolations(page: Page) {
  const { violations } = await new AxeBuilder({ page }).analyze()
  expect(violations).toEqual([])
}

test('a visitor picks a topic, answers, and sends an inquiry', async ({ page }) => {
  await page.goto(routes.contact())
  await expect(
    page.getByRole('heading', { level: 2, name: 'С какво можем да помогнем?' }),
  ).toBeVisible()
  await expect(page.getByText('Стъпка 1 от 3')).toBeVisible()
  await noViolations(page)

  await page.getByRole('button', { name: /^Друго/ }).click()
  const step2 = page.getByRole('heading', { name: 'За какво става дума?' })
  await expect(step2).toBeFocused()

  await page.getByRole('button', { name: 'Напред' }).click()
  await expect(page.getByText('Попълнете това поле.')).toBeVisible()
  await expect(page.getByLabel('Тема', { exact: true })).toBeFocused()
  await page.getByLabel('Тема', { exact: true }).fill('Тестов въпрос')
  await page.getByRole('button', { name: 'Напред' }).click()

  await expect(page.getByRole('heading', { name: 'Вашите данни' })).toBeFocused()
  // The message says what it's for (the client, 20.12.2026), and is still optional: this inquiry
  // goes without one.
  await expect(page.getByLabel('Съобщение (описание на запитването)')).toHaveValue('')
  await page.getByRole('button', { name: 'Изпрати' }).click()
  await expect(page.getByText('Нужно е съгласието ви, за да изпратим запитването.')).toBeVisible()
  await expect(page.getByLabel('Имейл', { exact: true })).toHaveAttribute('aria-invalid', 'true')
  await noViolations(page)

  // Back keeps what was entered.
  await page.getByRole('button', { name: 'Назад' }).click()
  await expect(page.getByLabel('Тема', { exact: true })).toHaveValue('Тестов въпрос')
  await page.getByRole('button', { name: 'Напред' }).click()

  await page.getByLabel('Име', { exact: true }).fill('Тестов посетител')
  await page.getByLabel('Имейл', { exact: true }).fill('test@example.com')
  await page.getByRole('checkbox', { name: /Съгласен съм/ }).check()
  // The server ignores anything sent within 3 s of opening the wizard.
  await page.waitForTimeout(3100)
  await page.getByRole('button', { name: 'Изпрати' }).click()

  await expect(page.getByRole('heading', { name: 'Благодарим!' })).toBeFocused()
  await expect(page.getByRole('link', { name: 'Към началната страница' })).toBeVisible()
  await noViolations(page)
})

// «Обучение» stands for a course, a voucher and company training (Trello #9).
test('Step 1 has four topics, and «Обучение» asks about the course, its kind and the company', async ({
  page,
}) => {
  await page.goto(routes.contact())
  const topics = wizard(page).getByRole('list').first().getByRole('button')
  await expect(topics).toHaveCount(4)
  await expect(topics.first()).toContainText('Обучение')

  await topics.first().click()
  await expect(page.getByRole('heading', { name: 'Детайли за обучението' })).toBeFocused()
  await expect(page.getByLabel('Курс', { exact: true })).toHaveValue('')
  // «Вид обучение» (the client, 20.12.2026): two options, neither chosen; no «Валидиране / Изпит».
  const kind = page.getByRole('group', { name: 'Вид обучение' })
  await expect(kind.getByRole('radio')).toHaveCount(2)
  await expect(kind.getByRole('radio', { name: 'Безплатно по проект/с ваучер' })).not.toBeChecked()
  await expect(kind.getByRole('radio', { name: 'Индивидуална програма' })).not.toBeChecked()
  await expect(page.getByLabel('Фирма', { exact: true })).toBeHidden()
  await noViolations(page)

  // Nothing is required until the training is for a company.
  await page.getByRole('checkbox', { name: 'Обучението е за фирма' }).check()
  await page.getByRole('button', { name: 'Напред' }).click()
  await expect(page.getByText('Попълнете това поле.')).toBeVisible()
  await expect(page.getByLabel('Фирма', { exact: true })).toBeFocused()
  await noViolations(page)
  await page.getByRole('checkbox', { name: 'Обучението е за фирма' }).uncheck()
  await page.getByRole('button', { name: 'Напред' }).click()
  await expect(page.getByRole('heading', { name: 'Вашите данни' })).toBeFocused()
})

test('the old links to the three kinds of training open «Обучение»', async ({ page }) => {
  await page.goto(routes.contact('kursove'))
  await expect(page.getByRole('heading', { name: 'Детайли за обучението' })).toBeVisible()
  await expect(page.getByRole('checkbox', { name: 'Обучението е за фирма' })).not.toBeChecked()

  // Company training opens with the company's fields.
  await page.goto(routes.contact('firmeno-obuchenie'))
  await expect(page.getByRole('checkbox', { name: 'Обучението е за фирма' })).toBeChecked()
  await expect(page.getByLabel('Фирма', { exact: true })).toBeVisible()

  // From a voucher page «Вид обучение» has to be answered; nothing is chosen for the visitor.
  await page.goto(routes.contact('vaucheri'))
  await page.getByRole('button', { name: 'Напред' }).click()
  await expect(page.getByText('Изберете една от възможностите.')).toBeVisible()
  await expect(page.getByRole('radio', { name: 'Безплатно по проект/с ваучер' })).not.toBeChecked()
  await page.getByRole('radio', { name: 'Индивидуална програма' }).check()
  await page.getByRole('button', { name: 'Напред' }).click()
  await expect(page.getByRole('heading', { name: 'Вашите данни' })).toBeFocused()
})

test('a link preselects the topic and starts at Step 2', async ({ page }) => {
  await page.goto(routes.contact('prevodi'))

  await expect(page.getByRole('heading', { name: 'Детайли за превода' })).toBeVisible()
  await expect(page.getByText('Стъпка 2 от 3')).toBeVisible()
  await expect(
    page.getByRole('radiogroup', { name: 'Офис' }).or(page.getByRole('group', { name: 'Офис' })),
  ).toBeVisible()
  // Three kinds, written translation chosen by default (Trello #8; the client, 20.12.2026:
  // interpreting is agreed separately, and a translation is often legalised too).
  const kinds = page.getByRole('group', { name: 'Вид превод' })
  await expect(kinds.getByRole('radio')).toHaveCount(3)
  await expect(kinds.locator('label')).toHaveText([
    'Писмен превод',
    'Легализация',
    'Писмен превод и легализация',
  ])
  await expect(kinds.getByRole('radio', { name: 'Писмен превод', exact: true })).toBeChecked()
  await expect(kinds.getByRole('radio', { name: 'Легализация', exact: true })).not.toBeChecked()
  // The day it's needed by is optional (Trello #7), typed as «дд.мм.гггг» (v0.87.0).
  const neededBy = page.getByLabel('До кога ви трябва? (по избор)')
  await expect(neededBy).toHaveAttribute('inputmode', 'numeric')
  await expect(neededBy).toHaveAttribute('placeholder', 'дд.мм.гггг')
  await expect(neededBy).toHaveAccessibleDescription(
    'Ден, месец и година, до една година напред. Оставете празно, ако няма срок.',
  )
  await noViolations(page)

  const error = page.getByText('Въведете цяла дата, от днес до една година напред.')
  await neededBy.pressSequentially('1')
  await page.getByRole('button', { name: 'Напред' }).click()
  await expect(error).toBeVisible()
  await neededBy.fill('')
  await page.getByRole('button', { name: 'Напред' }).click()
  await expect(error).toBeHidden()
  await expect(page.getByText('Изберете една от възможностите.')).toBeVisible()
})

// «Вид превод»'s three cards (v0.96.4): one row where the step has room for three, else one under
// another; a row's cards are one height, and no label runs out of its card.
test('the three kinds of translation sit in one row where they fit', async ({ page }) => {
  for (const [width, rows] of [
    [1440, 1],
    [1024, 3],
    [768, 1],
    [390, 3],
    [360, 3],
  ] as const) {
    await page.setViewportSize({ width, height: 900 })
    await page.goto(routes.contact('prevodi'))
    const cards = page.getByRole('group', { name: 'Вид превод' }).locator('label')
    const boxes = (await Promise.all((await cards.all()).map((card) => card.boundingBox()))).map(
      (box) => box!,
    )
    expect(new Set(boxes.map((box) => Math.round(box.y))).size, `${width}px`).toBe(rows)
    if (rows === 1) {
      const heights = boxes.map((box) => box.height)
      expect(Math.max(...heights) - Math.min(...heights), `${width}px`).toBeLessThanOrEqual(1)
    }
    for (const card of await cards.all()) {
      expect(await card.evaluate((label) => label.scrollWidth <= label.clientWidth)).toBe(true)
    }
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth),
    ).toBe(true)
  }
})

/**
 * The inquiry the wizard sends, caught on its way to the server and stopped there, so nothing is
 * stored (and the per-address limit isn't spent). The wizard then shows its send error.
 */
async function catchInquiry(page: Page) {
  const caught: { topic: string; answers: { question: string; answer: string }[] }[] = []
  // The wizard posts its form to /api/inquiry (v0.97.14).
  await page.route('**/api/inquiry', async (route) => {
    const request = route.request()
    if (request.method() !== 'POST') return route.fallback()
    const body = request.postDataBuffer()?.toString('utf8') ?? ''
    const json = body.match(/name="[^"]*inquiry"\r\n\r\n([\s\S]*?)\r\n--/)?.[1]
    if (json) caught.push(JSON.parse(json))
    await route.abort()
  })
  return caught
}

async function sendStep3(page: Page) {
  await page.getByLabel('Име', { exact: true }).fill('Тестов посетител')
  await page.getByLabel('Имейл', { exact: true }).fill('test@example.com')
  const privacy = page.getByRole('checkbox', { name: /Съгласен съм/ })
  if (!(await privacy.isChecked())) await privacy.check()
  await page.getByRole('button', { name: 'Изпрати' }).click()
  await expect(page.getByText('Запитването не беше изпратено.', { exact: false })).toBeVisible()
}

// The client, 20.12.2026: what each new option is sent as. «Безплатно по проект/с ваучер» goes
// as a voucher inquiry, «Индивидуална програма» as a course one, each with the answer as seen.
test('the course step’s and the translation step’s answers are sent as the visitor saw them', async ({
  page,
}) => {
  const caught = await catchInquiry(page)

  await page.goto(routes.contact('kursove'))
  await page.getByRole('radio', { name: 'Безплатно по проект/с ваучер' }).check()
  await page.getByRole('button', { name: 'Напред' }).click()
  await sendStep3(page)
  await page.getByRole('button', { name: 'Назад' }).click()
  await page.getByRole('radio', { name: 'Индивидуална програма' }).check()
  await page.getByRole('button', { name: 'Напред' }).click()
  await sendStep3(page)
  await expect.poll(() => caught.length).toBe(2)
  expect(caught.map(({ topic }) => topic)).toEqual(['voucher', 'course'])
  expect(caught.map(({ answers }) => answers)).toEqual([
    [{ question: 'Вид обучение', answer: 'Безплатно по проект/с ваучер' }],
    [{ question: 'Вид обучение', answer: 'Индивидуална програма' }],
  ])

  await page.goto(routes.contact('prevodi'))
  await page.getByRole('radio', { name: 'Писмен превод и легализация' }).check()
  // The languages: typed where the site has no list of them, else «На» picked from the chips.
  const from = page.getByRole('textbox', { name: 'От', exact: true })
  if (await from.count()) {
    await from.fill('Български')
    await page.getByRole('textbox', { name: 'На', exact: true }).fill('Английски')
  } else {
    await page.getByRole('group', { name: 'На', exact: true }).getByRole('radio').nth(1).check()
  }
  await page.getByRole('radio', { name: /^Пловдив/ }).check()
  await page.getByRole('button', { name: 'Напред' }).click()
  await sendStep3(page)
  await expect.poll(() => caught.length).toBe(3)
  expect(caught[2]!.topic).toBe('translation')
  expect(caught[2]!.answers).toContainEqual({
    question: 'Вид превод',
    answer: 'Писмен превод и легализация',
  })
})

test('«До кога ви трябва?» takes only a day from today to a year on', async ({ page }) => {
  await page.goto(routes.contact('prevodi'))
  const neededBy = page.getByLabel('До кога ви трябва? (по избор)')
  const type = async (digits: string) => {
    await neededBy.fill('')
    await neededBy.pressSequentially(digits)
  }
  // A digit no day can follow isn't taken; the dots come with the digits.
  await type('32')
  await expect(neededBy).toHaveValue('3')
  await type('3104')
  await expect(neededBy).toHaveValue('31.0')
  await type('0113')
  await expect(neededBy).toHaveValue('01.1')
  // Yesterday, and the day after a year on: the year's last digit isn't taken.
  const days = neededByDays()
  const [today, last] = [typedDay(shownDay(days[0]!))!, typedDay(shownDay(days.at(-1)!))!]
  const digitsOf = (iso: string) => `${iso.slice(8, 10)}${iso.slice(5, 7)}${iso.slice(0, 4)}`
  const shift = (iso: string, by: number) => {
    const day = new Date(`${iso}T12:00:00.000Z`)
    day.setUTCDate(day.getUTCDate() + by)
    return day.toISOString().slice(0, 10)
  }
  for (const outside of [shift(today, -1), shift(last, 1)]) {
    await type(digitsOf(outside))
    await expect(neededBy).toHaveValue(shownDay(digitsOf(outside).slice(0, 7)))
  }
  // Backspace over a dot takes the digit before it too.
  await type('3112')
  await neededBy.press('Backspace')
  await neededBy.press('Backspace')
  await expect(neededBy).toHaveValue('31')
  // A day in range is taken whole; one pasted as «2026-12-31» is read too.
  await type(digitsOf(last))
  await expect(neededBy).toHaveValue(shownDay(digitsOf(last)))
  await neededBy.fill(today)
  await expect(neededBy).toHaveValue(shownDay(digitsOf(today)))
  await page.getByRole('button', { name: 'Напред' }).click()
  await expect(page.getByText('Въведете цяла дата, от днес до една година напред.')).toBeHidden()
})

test('files dropped on the homepage reach the wizard', async ({ page }) => {
  await page.goto(routes.home())
  const chooser = page.waitForEvent('filechooser')
  await page.getByRole('button', { name: 'Избери файл' }).click()
  await (
    await chooser
  ).setFiles({
    name: 'diploma.pdf',
    mimeType: 'application/pdf',
    buffer: Buffer.from('%PDF-1.4 test\n%%EOF'),
  })

  await expect(page).toHaveURL(routes.contact('prevodi'))
  await expect(page.getByText('diploma.pdf')).toBeVisible()
  await expect(page.getByRole('button', { name: 'Премахни diploma.pdf' })).toBeVisible()
})

test('the offices and locations', async ({ page }) => {
  await page.goto(routes.contact())

  await expect(page.getByRole('link', { name: '+359 886 601 108' })).toHaveAttribute(
    'href',
    'tel:+359886601108',
  )
  await expect(page.getByRole('link', { name: 'trans@euro-alliance.net' })).toHaveAttribute(
    'href',
    'mailto:trans@euro-alliance.net',
  )
  const sofia = page.locator('#sofia')
  await expect(sofia.getByRole('heading', { name: 'ул. Георги С. Раковски 125' })).toBeVisible()
  await expect(sofia.getByRole('link', { name: 'Маршрут' })).toHaveAttribute(
    'href',
    /google\.com\/maps\/dir/,
  )
  await expect(sofia.getByRole('button', { name: 'Копирай адреса' })).toBeVisible()

  // Working hours (Trello #10): the Office card has the week and the season's week, a Location
  // card the week that applies today.
  const central = page.getByRole('article').filter({ hasText: 'office@euro-alliance.net' })
  await expect(central.getByText('Работно време', { exact: true })).toBeVisible()
  await expect(central.getByText('Работно време от 15 юни до 1 септември')).toBeVisible()
  await expect(central.getByText('пон–чет')).toBeVisible()
  await expect(central.getByText('8:30–18:00')).toBeVisible()
  await expect(central.getByText('почивен ден')).toBeVisible()
  await expect(sofia.getByText('пон–пет')).toBeVisible()
  await expect(sofia.getByText('почивни дни')).toBeVisible()
  await expect(wizard(page)).toBeVisible()
})

// Option A (docs/contact-offices.md): the offices at one address share a card, the wizard keeps
// its own height, and a globe takes the room left under it.
const officesSection = (page: Page) => page.locator('section[aria-labelledby="offices-title"]')

test('offices at one address share a card, with their hours once', async ({ page }) => {
  await page.goto(routes.contact())
  const cards = officesSection(page).getByRole('article')
  await expect(cards).toHaveCount(2)

  const plovdiv = cards.first()
  await expect(plovdiv.getByRole('heading', { level: 3, name: 'ул. Самара №13' })).toBeVisible()
  await expect(plovdiv.getByText('Пловдив · курсове и преводи')).toBeVisible()
  await expect(plovdiv.getByRole('heading', { level: 4 })).toHaveText([
    'Централен офис, Пловдив',
    'Преводи, Пловдив',
  ])
  await expect(plovdiv.getByRole('link', { name: '+359 886 601 108' })).toBeVisible()
  await expect(plovdiv.getByRole('link', { name: 'prevod@euro-alliance.net' })).toHaveAttribute(
    'href',
    'mailto:prevod@euro-alliance.net',
  )
  await expect(plovdiv.getByText('Работно време', { exact: true })).toHaveCount(1)
  await expect(plovdiv.getByText(/^IBAN /)).toBeVisible()
  // Each day is paired with its hours for screen readers.
  await expect(plovdiv.locator('dl dt').first()).toHaveText('пон–чет')
  await expect(plovdiv.locator('dl dd').first()).toHaveText('8:30–18:00')

  const sofia = cards.nth(1)
  await expect(sofia.getByRole('heading', { level: 3, name: 'Преводи, София' })).toBeVisible()
  await expect(sofia.getByText('Работно време', { exact: true })).toHaveCount(1)
  await noViolations(page)
})

const boxOf = async (page: Page, selector: string) =>
  (await page.locator(selector).first().boundingBox()) ?? { x: 0, y: 0, width: 0, height: 0 }

/** The room under the wizard beside the offices, less the 24px above the globe. */
async function roomUnderWizard(page: Page) {
  const form = await boxOf(page, 'main form')
  const cards = officesSection(page).getByRole('article')
  const last = (await cards.last().boundingBox())!
  return last.y + last.height - (form.y + form.height) - 24
}

test('the wizard keeps its height and the globe takes the room under it', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto(routes.contact(), { waitUntil: 'networkidle' })

  const room = await roomUnderWizard(page)
  expect(room).toBeGreaterThanOrEqual(140)
  const globe = page.locator('main canvas')
  await expect(globe).toBeVisible()
  await expect(globe).toHaveAttribute('aria-hidden', 'true')
  const size = (await globe.boundingBox())!
  expect(Math.abs(size.width - Math.min(340, room))).toBeLessThanOrEqual(1)
  expect(Math.abs(size.height - size.width)).toBeLessThanOrEqual(1)
  await noViolations(page)

  // Step 2 «Превод» is the wizard's tallest: no room, no globe.
  await page.getByRole('button', { name: /^Превод/ }).click()
  await expect(page.getByRole('heading', { name: 'Детайли за превода' })).toBeFocused()
  expect(await roomUnderWizard(page)).toBeLessThan(140)
  await expect(globe).toHaveCount(0)

  // Back on Step 1 it returns.
  await page.getByRole('button', { name: 'Назад' }).click()
  await expect(globe).toBeVisible()
})

test('on a phone there is no globe, and phones and emails are 48px rows', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto(routes.contact(), { waitUntil: 'networkidle' })

  await expect(page.locator('main canvas')).toHaveCount(0)
  await expect(page.getByRole('heading', { level: 2, name: 'Офиси' })).toBeVisible()
  const card = officesSection(page).getByRole('article').first()
  const cardBox = (await card.boundingBox())!
  for (const name of ['+359 886 601 108', 'office@euro-alliance.net', '+359 885 504 509']) {
    const row = (await card.getByRole('link', { name }).boundingBox())!
    expect(row.height).toBeGreaterThanOrEqual(48)
    expect(row.width).toBeGreaterThan(cardBox.width * 0.8)
  }
})

test('the globe stays still with reduced motion', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.addInitScript(() => {
    const clear = CanvasRenderingContext2D.prototype.clearRect
    ;(window as unknown as { draws: number }).draws = 0
    CanvasRenderingContext2D.prototype.clearRect = function (...args) {
      ;(window as unknown as { draws: number }).draws++
      return clear.apply(this, args)
    }
  })
  const draws = () => page.evaluate(() => (window as unknown as { draws: number }).draws)
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto(routes.contact(), { waitUntil: 'networkidle' })
  await expect.poll(draws).toBeGreaterThan(0)
  await page.waitForTimeout(600)
  const drawn = await draws()

  await page.mouse.wheel(0, 300)
  await page.waitForTimeout(1000)
  expect(await draws()).toBe(drawn)
})

// The user, 08.12.2026: a route to bare coordinates ended at the neighbours' door (Google snaps a
// point to the nearest place it lists). The route goes to the address in words.
test('«Маршрут» leads to the office’s address, not to a point beside it', async ({ page }) => {
  await page.goto(routes.contact())
  const links = page.getByRole('link', { name: 'Маршрут' })
  await expect(links).toHaveCount(2)
  const destinations = await links.evaluateAll((anchors) =>
    anchors.map((a) => new URL((a as HTMLAnchorElement).href).searchParams.get('destination')),
  )
  expect(destinations[0]).toContain('ул. Самара №13')
  expect(destinations[0]).toContain('Пловдив')
  expect(destinations[1]).toContain('ул. Георги С. Раковски 125')
  expect(destinations[1]).toContain('София')
  for (const destination of destinations) expect(destination).not.toMatch(/^\d+\.\d+,\d+\.\d+$/)
})

test('a map’s credit sits on its map in both cards of a row', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto(routes.contact())
  const credits = page.getByText('OpenMapTiles').locator('xpath=..')
  await expect(credits).toHaveCount(2)
  for (const credit of await credits.all()) {
    const map = credit.locator('xpath=preceding-sibling::a[1]')
    const [c, m] = await Promise.all([credit.boundingBox(), map.boundingBox()])
    expect(c!.y + c!.height).toBeLessThanOrEqual(m!.y + m!.height)
    expect(c!.y).toBeGreaterThan(m!.y)
  }
})

// The wizard's form goes to /api/inquiry, read as it arrives (security audit H1, v0.97.14).
test('the wizard’s form: only from this site, and no file past its limit', async ({
  request,
  baseURL,
}) => {
  const own = new URL(baseURL!).origin
  const send = (origin: string, address: string, buffer: Buffer) =>
    request.post('/api/inquiry', {
      headers: { origin, 'x-forwarded-for': address },
      multipart: {
        inquiry: JSON.stringify({ topic: 'translation' }),
        files: { name: 'test-a.pdf', mimeType: 'application/pdf', buffer },
      },
    })
  const small = Buffer.from('%PDF-1.4\n%%EOF')

  expect((await send('https://crm.example.test', '203.0.113.71', small)).status()).toBe(403)
  expect((await send('null', '203.0.113.72', small)).status()).toBe(403)

  // From this site, a file one byte past 20 MB stops the reading.
  const large = await send(own, '203.0.113.73', Buffer.alloc(20 * 1024 * 1024 + 1, 0x20))
  expect(large.status()).toBe(200)
  expect(await large.json()).toEqual({ ok: false, errors: { files: 'fileSize' } })
})
