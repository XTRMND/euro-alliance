import { randomUUID } from 'node:crypto'
import AxeBuilder from '@axe-core/playwright'
import { expect as baseExpect, type Locator, type Page, test } from '@playwright/test'
import { routes } from '@/lib/routes'
import { docxType, zip } from '../zip'

// The admin's shell (docs/admin-redesign.md, PR 6; Figma «07 CMS admin»): the login, the sidebar
// that mirrors the site, the top bar and the hairline sub-nav. The first account of an empty
// database is made here (CI's database has none); against a database that already has accounts,
// give one in E2E_ADMIN_EMAIL and E2E_ADMIN_PASSWORD.

// The admin's screens render on the server with their data: on a busy runner a navigation can
// take longer than the default 5 seconds.
const expect = baseExpect.configure({ timeout: 15_000 })

test.describe.configure({ mode: 'serial' })
// No stored consent: the admin sets no cookie banner. A dark system must not darken the admin.
test.use({
  viewport: { width: 1440, height: 960 },
  storageState: { cookies: [], origins: [] },
  colorScheme: 'dark',
})

const account = {
  email: process.env.E2E_ADMIN_EMAIL ?? 'e2e-admin@example.test',
  password: process.env.E2E_ADMIN_PASSWORD ?? randomUUID(),
}
let ready = false

test.beforeAll(async ({ request }) => {
  if (process.env.E2E_ADMIN_EMAIL) {
    ready = true
    return
  }
  const response = await request.post('/api/users/first-register', {
    data: { ...account, name: 'Тест Админ' },
  })
  ready = response.ok()
})

async function logIn(page: Page) {
  test.skip(
    !ready,
    'The database already has accounts: set E2E_ADMIN_EMAIL and E2E_ADMIN_PASSWORD.',
  )
  await page.goto('/admin/login')
  await page.getByLabel('Имейл').fill(account.email)
  await page.getByLabel('Парола').fill(account.password)
  await page.getByRole('button', { name: 'Вход' }).click()
  await expect(page.getByRole('complementary', { name: 'Меню' })).toBeVisible()
}

const axe = async (page: Page, include?: string[], withoutRules: string[] = []) => {
  let builder = new AxeBuilder({ page }).disableRules(withoutRules)
  for (const selector of include ?? []) builder = builder.include(selector)
  const { violations } = await builder.analyze()
  return violations.map((v) => `${v.id} (${v.nodes.length}): ${v.help}`)
}

// Security audit M2 (17.12.2026): the session cookie counts only from the site's own origins.
test('a signed-in cookie counts only from the site’s own origins', async ({ page }) => {
  await logIn(page)
  const me = async (headers: Record<string, string>) =>
    ((await (await page.request.get('/api/users/me', { headers })).json()) as { user: unknown })
      .user
  expect(await me({})).not.toBeNull()
  expect(await me({ Origin: new URL(page.url()).origin })).not.toBeNull()
  expect(await me({ Origin: 'https://crm.example.test' })).toBeNull()
  expect(await me({ Origin: 'null' })).toBeNull()
  expect(await me({ 'Sec-Fetch-Site': 'cross-site' })).toBeNull()
})

// Security audit M7: a locked account answers as a wrong password does, and the API goes no
// deeper than two levels.
test('a locked account can’t be told from a wrong password', async ({ page, request }) => {
  await logIn(page)
  const email = 'test-locked@example.test'
  const password = randomUUID()
  const created = await page.request.post('/api/users', {
    data: { email, password, name: 'Тестов заключен', role: 'editor' },
  })
  expect(created.ok()).toBe(true)
  const { doc } = (await created.json()) as { doc: { id: number } }
  try {
    const attempt = async (tried: string) => {
      const response = await request.post('/api/users/login', { data: { email, password: tried } })
      return [
        response.status(),
        ((await response.json()) as { errors: { message: string }[] }).errors[0]?.message,
      ]
    }
    const wrong = await attempt('wrong')
    for (let i = 0; i < 6; i++) await attempt('wrong')
    // Locked now: the right password gets the wrong password's answer, as does no account.
    expect(await attempt(password)).toEqual(wrong)
    const nobody = await request.post('/api/users/login', {
      data: { email: 'test-nobody@example.test', password: 'wrong' },
    })
    expect([
      nobody.status(),
      ((await nobody.json()) as { errors: { message: string }[] }).errors[0]?.message,
    ]).toEqual(wrong)
  } finally {
    await page.request.delete(`/api/users/${doc.id}`)
  }
  const deep = await page.request.get('/api/courses?depth=10&limit=1')
  expect(deep.status()).toBeLessThan(500)
})

// Security audit, Lows: the door for large uploads opens only for a session its account still
// holds; signing out ends it before its token expires.
test('a session ended by signing out no longer opens the door for large uploads', async ({
  playwright,
  baseURL,
}) => {
  test.skip(!ready, 'The database already has accounts.')
  const api = await playwright.request.newContext({ baseURL })
  const signIn = await api.post('/api/users/login', {
    data: { email: account.email, password: account.password },
  })
  expect(signIn.ok()).toBe(true)
  const { token } = (await signIn.json()) as { token: string }
  await api.dispose()

  const anonymous = await playwright.request.newContext({ baseURL })
  const send = () =>
    anonymous.post('/api/files', {
      headers: { Authorization: `JWT ${token}` },
      multipart: {
        title: 'Test file A',
        file: { name: 'a.pdf', mimeType: 'application/pdf', buffer: Buffer.alloc(200 * 1024) },
      },
    })
  // Payload refuses the file itself (it isn't a PDF), past the door.
  expect((await send()).status()).not.toBe(401)
  const out = await anonymous.post('/api/users/logout', {
    headers: { Authorization: `JWT ${token}` },
  })
  expect(out.ok()).toBe(true)
  expect((await send()).status()).toBe(401)
  await anonymous.dispose()
})

test('the login has the brand panel and the card, light whatever the system says', async ({
  page,
}) => {
  await page.goto('/admin/login')
  await expect(page.getByRole('heading', { level: 1, name: 'Вход' })).toBeVisible()
  await expect(page.getByText('Управление на съдържанието')).toBeVisible()
  await expect(page.getByText('ЕВРО-АЛИАНС ООД · от 1999 г.')).toBeVisible()
  await expect(page.getByText('Забравена парола?')).toBeVisible()
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light')
  // The card sits on paper, to the right of the navy panel.
  const background = await page.evaluate(() => getComputedStyle(document.body).backgroundColor)
  expect(background).toBe('rgb(247, 243, 236)')
  // Payload's small-screen template has no <main>: its two landmark rules aside, nothing.
  expect(await axe(page, undefined, ['landmark-one-main', 'region'])).toEqual([])
})

test('the sidebar mirrors the site and marks the open screen', async ({ page }) => {
  await logIn(page)
  const menu = page.getByRole('complementary', { name: 'Меню' })
  const content = menu.getByRole('navigation', { name: 'Съдържание' })
  await expect(content.locator('> ul > li')).toHaveText([
    /^Табло$/,
    /^Запитвания/,
    /^Начална страница$/,
    /^Обучения$/,
    /^Цени$/,
    /^Преводи$/,
    /^Новини$/,
    /^За нас$/,
    /^Контакти$/,
    /^Сайт$/,
  ])
  await expect(menu).not.toContainText('Глобални')
  await expect(menu).not.toContainText('Медия')
  await expect(menu.getByRole('navigation', { name: 'Профил' }).getByRole('link')).toHaveText([
    'Потребители',
    'Изход',
  ])
  await expect(content.getByRole('link', { name: 'Табло' })).toHaveAttribute('aria-current', 'page')
  await expect(page.getByRole('navigation', { name: 'Път' })).toHaveText(/Съдържание\s*\/\s*Табло/)
  // Payload's own header and nav toggle are gone.
  await expect(page.locator('.app-header')).toBeHidden()
})

test('the dashboard is one card: the overview, the two lists and the shortcuts', async ({
  page,
}) => {
  await logIn(page)
  await expect(page.getByRole('heading', { level: 1, name: 'Табло' })).toBeVisible()
  for (const label of ['Нови запитвания', 'Започват до 30 дни', 'Новини'])
    await expect(page.getByRole('term').filter({ hasText: label })).toBeVisible()
  await expect(page.getByRole('heading', { level: 2 })).toHaveText([
    'Последни запитвания',
    'Започват скоро',
    'Често редактирани',
  ])
  // No list of collections, and nothing called «Глобални».
  await expect(page.locator('.template-default__wrap')).not.toContainText('Глобални')
  await expect(page.getByRole('link', { name: '+ Нов курс' })).toHaveAttribute(
    'href',
    '/admin/collections/courses/create',
  )
  await expect(page.getByRole('link', { name: /Правни страници/ }).last()).toHaveAttribute(
    'href',
    '/admin/collections/legal-pages',
  )
  // The card fills the height under the top bar and the width beside the menu, 32px around it
  // (the user, 12.11.2026: the dashboard's card isn't held to 1096px).
  const card = await page.locator('[data-admin="card"]').boundingBox()
  expect(Math.round(card!.x)).toBe(280 + 32)
  expect(Math.round(card!.x + card!.width)).toBe(1440 - 32)
  expect(Math.round(card!.y + card!.height)).toBe(960 - 32)
  expect(await page.evaluate(() => document.documentElement.scrollHeight)).toBe(960)
  expect(await axe(page, ['[data-admin="dashboard"]'])).toEqual([])
})

test('a branch opens to a filtered list, with the sub-nav of its siblings', async ({ page }) => {
  await logIn(page)
  const content = page.getByRole('navigation', { name: 'Съдържание' })
  const branch = content.getByRole('button', { name: 'Обучения' })
  await expect(branch).toHaveAttribute('aria-expanded', 'false')
  await branch.click()
  await expect(branch).toHaveAttribute('aria-expanded', 'true')
  await content.getByRole('button', { name: 'Езикови курсове' }).click()
  await content.getByRole('link', { name: 'Курсове', exact: true }).first().click()

  await expect(page).toHaveURL(/\/admin\/collections\/courses\?where/)
  expect(new URL(page.url()).searchParams.get('where[category][equals]')).toBe('languages')
  await expect(content.getByRole('link', { name: 'Курсове', exact: true }).first()).toHaveAttribute(
    'aria-current',
    'page',
  )
  const tabs = page.getByRole('navigation', { name: 'Раздел' }).getByRole('link')
  await expect(tabs).toHaveText(['Програми', 'Курсове', 'Учебни системи', 'Изпити и сертификати'])
  await expect(tabs.nth(1)).toHaveAttribute('aria-current', 'page')
  await expect(page.getByRole('navigation', { name: 'Път' })).toHaveText(
    /Обучения\s*\/\s*Езикови курсове\s*\/\s*Курсове/,
  )

  // A sibling in the sub-nav opens its own list and takes the mark.
  await tabs.nth(3).click()
  await expect(page).toHaveURL(/\/admin\/collections\/certificates/)
  await expect(tabs.nth(3)).toHaveAttribute('aria-current', 'page')
})

test('the course list is one card, grouped by language, under its branch', async ({ page }) => {
  await logIn(page)
  await page.goto('/admin/collections/courses?where[category][equals]=languages')
  await expect(page.getByRole('heading', { level: 1, name: 'Курсове' })).toBeVisible()
  await expect(page.getByText('Езикови курсове · групирани по език')).toBeVisible()
  await expect(page.getByRole('columnheader')).toHaveText([
    'Заглавие',
    'Аудитория и формат',
    'Ниво',
    'Начало',
    'Места',
    'Цена',
    'Провежда се',
  ])
  // Every language has its group, in the list's order; the seeded database has no courses.
  const groups = page.locator('[data-admin="card"] tbody button')
  await expect(groups).toHaveText([
    /^Английски/,
    /^Немски/,
    /^Френски/,
    /^Български/,
    /^Испански/,
    /^Италиански/,
    /^Руски/,
  ])
  await expect(groups.first()).toContainText('няма курсове')
  await expect(page.getByRole('link', { name: '+ Нов курс' })).toHaveAttribute(
    'href',
    '/admin/collections/courses/create',
  )
  // «Групирай по» keeps the branch's filter in the address.
  await page.getByLabel('Групирай по').selectOption('audience')
  await expect(page).toHaveURL(/group=audience/)
  expect(new URL(page.url()).searchParams.get('where[category][equals]')).toBe('languages')
  await expect(page.getByText('Езикови курсове · групирани по аудитория')).toBeVisible()
  // The layout rule: one card to the bottom margin, no page scroll.
  const card = await page.locator('[data-admin="card"]').boundingBox()
  expect(Math.round(card!.y + card!.height)).toBe(960 - 32)
  expect(await page.evaluate(() => document.documentElement.scrollHeight)).toBe(960)
  expect(await axe(page, ['[data-admin="list"]'])).toEqual([])
})

test('the news list and the inquiries follow the same pattern', async ({ page }) => {
  await logIn(page)
  await page.goto('/admin/collections/news')
  await expect(page.getByRole('heading', { level: 1, name: 'Новини' })).toBeVisible()
  await expect(page.getByRole('link', { name: 'Чернови' })).toBeVisible()
  await expect(page.getByText('Тук още няма новини.')).toBeVisible()
  expect(await axe(page, ['[data-admin="list"]'])).toEqual([])

  await page.goto('/admin/collections/inquiries')
  await expect(page.getByRole('heading', { level: 1, name: 'Запитвания' })).toBeVisible()
  await expect(
    page.getByText('Пазят се 1 година, освен ако не са довели до договор.'),
  ).toBeVisible()
  // The three statuses of the brief, and «Всички». (Other specs send inquiries through the
  // wizard, so how many are new isn't fixed here.)
  const chips = page.locator('[data-admin="list"] > header').getByRole('link')
  await expect(chips).toHaveText([/^Нови \(\d+\)$/, 'В работа', 'Приключени', 'Всички'])
  await chips.nth(2).click()
  await expect(page).toHaveURL(/status=closed/)
  await expect(chips.nth(2)).toHaveAttribute('aria-current', 'true')
  await expect(page.getByText('Няма запитвания с този филтър.')).toBeVisible()
  await expect(page.getByRole('link', { name: 'Маршрутизиране на запитвания' })).toHaveAttribute(
    'href',
    '/admin/globals/inquiry-routing',
  )
  expect(await axe(page, ['[data-admin="list"]'])).toEqual([])
})

test('a course is edited in tabs, and its groups are rows with real names', async ({ page }) => {
  await logIn(page)
  // An obviously fake course (the year 2099), removed again at the end.
  const created = await page.request.post('/api/courses?locale=bg', {
    data: { title: 'Тестов курс E2E', category: 'languages', topic: 'english', _status: 'draft' },
  })
  expect(created.ok()).toBe(true)
  const { doc } = (await created.json()) as { doc: { id: number } }
  try {
    await page.goto(`/admin/collections/courses/${doc.id}`)
    await expect(page.getByRole('heading', { level: 1, name: 'Тестов курс E2E' })).toBeVisible()
    await expect(page.getByRole('navigation', { name: 'Път' })).toHaveText(
      /Обучения\s*\/\s*Езикови курсове\s*\/\s*Курсове\s*\/\s*Тестов курс E2E/,
    )
    const tabs = page.locator('.tabs-field__tabs').getByRole('button')
    await expect(tabs).toHaveText(['Съдържание', 'Групи', 'Цени', 'SEO и адрес'])
    // No «API» tab; «Версии» sits beside the title.
    await expect(page.locator('.doc-tabs')).not.toContainText('API')
    // A localized field carries the content language's badge instead of «— Български».
    const badge = page.locator('.field-label .localized').first()
    expect(await badge.evaluate((el) => getComputedStyle(el, '::after').content)).toBe('"БГ"')

    await tabs.nth(1).click()
    await expect(page.getByText('Курсът няма групи')).toBeVisible()
    await page.getByRole('button', { name: 'Добави група' }).click()
    await page.getByLabel('Начало').fill('2099-11-03')
    // The timetable is days to tick and times to pick (v0.91.0).
    const days = page.getByRole('group', { name: 'Учебни дни' })
    await days.getByRole('checkbox', { name: 'вторник' }).check()
    await days.getByRole('checkbox', { name: 'четвъртък' }).check()
    await page.getByLabel('От', { exact: true }).fill('18:00')
    await page.getByLabel('До', { exact: true }).fill('20:50')
    await page.getByLabel('Свободни места').fill('5')
    await page.getByRole('button', { name: 'Запази групата' }).click()
    // The row is named by its start date and timetable, never «Item 01».
    const row = page.getByRole('button', { name: /3 ноември 2099 · вт и чт, 18:00–20:50/ })
    await expect(row).toBeVisible()
    await expect(row).toContainText('5 свободни места')
    await expect(row).not.toContainText('Незаписано')
    await expect(page.locator('body')).not.toContainText('Item 01')
    // A second timetable is an alternative («или»); an end before the start is refused.
    await row.click()
    await page.getByRole('button', { name: 'Друго разписание («или»)' }).click()
    await page
      .getByRole('group', { name: 'Учебни дни, разписание 2' })
      .getByRole('checkbox', { name: 'събота' })
      .check()
    await page.getByLabel('От', { exact: true }).last().fill('12:00')
    await page.getByLabel('До', { exact: true }).last().fill('09:00')
    await page.getByRole('button', { name: 'Запази групата' }).click()
    await expect(page.getByRole('alert').filter({ hasText: 'Разписание' })).toHaveText(
      'Разписание: Краят е след началото.',
    )
    await page.getByLabel('До', { exact: true }).last().fill('13:00')
    await page.getByRole('button', { name: 'Запази групата' }).click()
    await expect(
      page.getByRole('button', {
        name: /3 ноември 2099 · вт и чт, 18:00–20:50 или сб, 12:00–13:00/,
      }),
    ).toBeVisible()

    await tabs.nth(2).click()
    await expect(page.getByText('Курсът няма цена: на сайта е «Попитайте».')).toBeVisible()
    await expect(page.getByRole('link', { name: /Промени в «Цени»/ })).toBeVisible()
  } finally {
    await page.request.delete(`/api/courses/${doc.id}`)
  }
})

test('prices are typed in place and stored only on «Запази промените»', async ({ page }) => {
  await logIn(page)
  // An obviously fake course with a group in 2099, removed again at the end.
  const created = await page.request.post('/api/courses?locale=bg', {
    data: { title: 'Тестов курс Цени', category: 'languages', topic: 'english', _status: 'draft' },
  })
  expect(created.ok()).toBe(true)
  const { doc } = (await created.json()) as { doc: { id: number } }
  try {
    const group = await page.request.post('/api/groups?locale=bg', {
      data: { course: doc.id, start: '2099-11-03T00:00:00.000Z' },
    })
    expect(group.ok()).toBe(true)

    await page
      .getByRole('navigation', { name: 'Съдържание' })
      .getByRole('link', { name: 'Цени' })
      .click()
    await expect(page.getByRole('heading', { level: 1, name: 'Цени' })).toBeVisible()
    // One card at the full height: the page itself doesn't scroll.
    expect(
      await page.evaluate(() => document.documentElement.scrollHeight <= window.innerHeight),
    ).toBe(true)
    const save = page.getByRole('button', { name: 'Запази промените' })
    await expect(save).toBeDisabled()

    // The course has a row for the whole course and one for its group.
    const base = page.getByLabel('Цена: Тестов курс Цени, Целия курс', { exact: true })
    const ofGroup = page.getByLabel('Цена: Тестов курс Цени, Група · 03.11.2099', { exact: true })
    await expect(base).toHaveValue('')
    await base.fill('abc')
    await expect(page.locator('[data-admin="list"]').getByRole('status')).toHaveText(
      '1 незаписана промяна',
    )
    await save.click()
    await expect(page.getByText('Цената е число, например 495 или 460,16.')).toBeVisible()
    await page.getByRole('button', { name: 'Отмени' }).click()
    await expect(base).toHaveValue('')
    await expect(page.locator('[data-admin="list"]').getByRole('status')).toHaveText('')

    await base.fill('1234,5')
    await ofGroup.fill('999')
    await page.getByLabel('Редовна цена: Тестов курс Цени, Група · 03.11.2099').fill('1234,5')
    await page.getByLabel('Етикет: Тестов курс Цени, Група · 03.11.2099').selectOption('Промоция')
    await expect(page.locator('[data-admin="list"]').getByRole('status')).toHaveText(
      '2 незаписани промени',
    )
    await expect(page.getByText('Незаписано')).toHaveCount(2)
    // Nothing is stored before the save.
    const stored = async () =>
      (
        (await (
          await page.request.get(`/api/prices?where[course][equals]=${doc.id}&depth=0&locale=bg`)
        ).json()) as { docs: { price: number; group?: number; label?: string }[] }
      ).docs
    expect(await stored()).toHaveLength(0)
    await save.click()
    await expect(page.locator('[data-admin="list"]').getByRole('status')).toHaveText('')
    await expect(save).toBeDisabled()
    await expect.poll(async () => (await stored()).length).toBe(2)
    const prices = await stored()
    expect(prices.map((price) => price.price).sort((a, b) => a - b)).toEqual([999, 1234.5])
    expect(prices.find((price) => price.group)?.label).toBe('promotion')

    // «Промоции» keeps the group's row (it has a regular price), not the base price.
    await page.getByRole('button', { name: 'Промоции' }).click()
    await expect(ofGroup).toHaveValue('999')
    await expect(base).toHaveCount(0)
    await page.getByRole('button', { name: 'Всички', exact: true }).click()

    // An emptied row deletes its price.
    await ofGroup.fill('')
    await page.getByLabel('Редовна цена: Тестов курс Цени, Група · 03.11.2099').fill('')
    await page.getByLabel('Етикет: Тестов курс Цени, Група · 03.11.2099').selectOption('')
    await save.click()
    await expect(save).toBeDisabled()
    await expect.poll(async () => (await stored()).length).toBe(1)

    expect(await axe(page, ['[data-admin="list"]'])).toEqual([])
  } finally {
    await page.request.delete(`/api/courses/${doc.id}`)
  }
})

test('the live preview shows the page from what is typed, before it is saved', async ({
  page,
  browser,
}) => {
  await logIn(page)
  // An obviously fake draft course, removed again at the end.
  const created = await page.request.post('/api/courses?locale=bg', {
    data: {
      title: 'Тестов курс Преглед',
      category: 'languages',
      topic: 'english',
      _status: 'draft',
    },
  })
  expect(created.ok()).toBe(true)
  const { doc } = (await created.json()) as { doc: { id: number } }
  try {
    // The preview is the course's own address with a marker. It's for editors: a visitor gets
    // the 404 page of an unpublished course. Only a preview may be framed, and only by the site.
    const address = `/courses/preview?preview=courses.${doc.id}&locale=bg`
    const visitor = await browser.newContext()
    expect((await visitor.request.get(address)).status()).toBe(404)
    await visitor.close()
    const framed = await page.request.get(address)
    expect(framed.status()).toBe(200)
    expect(framed.headers()['content-security-policy']).toContain("frame-ancestors 'self'")
    expect(framed.headers()['x-frame-options']).toBe('SAMEORIGIN')
    const home = await page.request.get('/')
    expect(home.headers()['content-security-policy']).toContain("frame-ancestors 'none'")
    expect(home.headers()['x-frame-options']).toBe('DENY')

    await page.goto(`/admin/collections/courses/${doc.id}`)
    await page.locator('.live-preview-toggler').click()
    const preview = page.frameLocator('.live-preview-window iframe')
    // The draft's own page, in the site's template.
    await expect(preview.getByRole('heading', { level: 1 })).toHaveText('Тестов курс Преглед')
    await expect(preview.getByRole('contentinfo')).toBeVisible()
    await expect(preview.locator('section[aria-labelledby="consent-title"]')).toBeHidden()

    await page.locator('#field-title').fill('Тестов курс, още незаписан')
    await expect(preview.getByRole('heading', { level: 1 })).toHaveText(
      'Тестов курс, още незаписан',
    )
    // Nothing was saved by previewing.
    const stored = (await (
      await page.request.get(`/api/courses/${doc.id}?draft=true&locale=bg`)
    ).json()) as { title: string }
    expect(stored.title).toBe('Тестов курс Преглед')
  } finally {
    await page.request.delete(`/api/courses/${doc.id}`)
  }
})

test('a programme’s sections are named rows, added from a grouped drawer', async ({ page }) => {
  await logIn(page)
  const programmes = (await (
    await page.request.get('/api/programs?where[type][equals]=language&limit=1&depth=0&draft=true')
  ).json()) as { docs: { id: number; audience?: string }[] }
  test.skip(programmes.docs.length === 0, 'No language programme in this database.')
  await page.goto(`/admin/collections/programs/${programmes.docs[0].id}`)
  const tabs = page.locator('.tabs-field__tabs').first().getByRole('button')
  await expect(tabs.filter({ visible: true })).toHaveText([
    'Начало на страницата',
    'Курсове',
    'Тетрадката',
    // The free level test, on an adults' programme only (v0.98.0).
    ...(programmes.docs[0].audience === 'adults' ? ['Тест за входно ниво'] : []),
    'Секции',
    'SEO и адрес',
  ])
  await tabs.filter({ hasText: 'Секции' }).click()
  await expect(page.getByText('Секциите се показват на страницата в този ред.')).toBeVisible()
  // A row says what it is and what it holds, never «Item 01» or the block's code name.
  const rows = page.locator('.blocks-field__row')
  await expect(rows.first()).toBeVisible()
  await expect(page.locator('.blocks-field')).not.toContainText(/Item \d|features|faqColumns/)

  await page.getByRole('button', { name: 'Добави секция' }).click()
  const drawer = page.locator('.drawer--is-open')
  await expect(drawer.getByRole('heading', { name: 'Добави секция' })).toBeVisible()
  // The search is ready to type in as the panel opens.
  await expect(drawer.getByPlaceholder('Търси секция…')).toBeFocused()
  await expect(drawer.locator('.blocks-drawer__block-group-label')).toHaveText([
    'Съдържание',
    'Курсове и програми',
    'Контакт и проекти',
  ])
  await expect(drawer.getByRole('button', { name: 'Въпроси в две колони' })).toBeVisible()
  await expect(drawer.getByRole('button', { name: 'От какво зависи цената' })).toBeVisible()
})

test('«За нас» is edited by section, and Навигация shows where its links go', async ({ page }) => {
  await logIn(page)
  await page.goto('/admin/globals/about')
  const rail = page.locator('.section-rail > .tabs-field__tabs-wrap').getByRole('button')
  await expect(rail).toHaveText([
    'Начало',
    'История',
    'В цифри',
    'Кого обучаваме',
    'Екип',
    'Стандарти',
    'Лицензи',
    'Документи',
    'Проекти',
    'SEO',
  ])
  // The rail stands beside the form, not above it.
  const [railBox, formBox] = await Promise.all([
    page.locator('.section-rail > .tabs-field__tabs-wrap').boundingBox(),
    page.locator('.section-rail > .tabs-field__content-wrap').boundingBox(),
  ])
  expect(railBox!.x + railBox!.width).toBeLessThanOrEqual(formBox!.x)
  await rail.filter({ hasText: 'История' }).click()
  await expect(page.getByText('Събития', { exact: true }).first()).toBeVisible()

  await page.goto('/admin/globals/navigation')
  await expect(page.locator('.tabs-field__tabs').first().getByRole('button')).toHaveText([
    'Горна лента',
    'Долна част',
  ])
  // The preview lays the header out from the form: a link's text shows in it.
  const preview = page.getByRole('img', { name: 'Преглед на горната лента на сайта' })
  await expect(preview).toBeVisible()
  const first = page.locator('.array-field__row').first()
  await expect(first).toContainText(/Страница · |Програма|Курс|Само подменю|Адрес/)
  await expect(page.locator('.global-edit--navigation')).not.toContainText(/Item \d/)
  await expect(page.getByRole('button', { name: 'Добави връзка' }).first()).toBeVisible()
})

/** The options an open select's menu shows that something else covers or cuts off (by the point
 *  at each one's centre). Options scrolled out of the menu's own list don't count. */
const hiddenOptions = (menu: Locator) =>
  menu.evaluate((m) => {
    const list = m.querySelector('.rs__menu-list')!.getBoundingClientRect()
    const hidden: string[] = []
    for (const option of m.querySelectorAll('.rs__option')) {
      const box = option.getBoundingClientRect()
      if (box.bottom <= list.top + 1 || box.top >= list.bottom - 1) continue
      const y = Math.min(Math.max(box.top + box.height / 2, list.top + 2), list.bottom - 2)
      const hit = document.elementFromPoint(box.left + box.width / 2, y)
      if (!hit || !option.contains(hit)) hidden.push(option.textContent ?? '')
    }
    return hidden
  })

// v0.97.15: the card around a link's «Води към» cut its menu off, down (screen 1) and up (screen
// 2). A select's menu reaches past the cards and rows around it.
test('a select’s menu on Навигация opens whole, down or up, on a desktop and a phone', async ({
  page,
}) => {
  await logIn(page)
  for (const viewport of [
    { width: 1440, height: 960 },
    { width: 390, height: 844 },
  ]) {
    // A tab of its own: the form left unsaved closes with it.
    const tab = await page.context().newPage()
    await tab.setViewportSize(viewport)
    await tab.goto('/admin/globals/navigation')
    // The form keeps the last tab open: the header's links.
    await tab.getByRole('button', { name: 'Горна лента', exact: true }).click()
    const columns = tab.locator('.global-edit--navigation .row__fields > .array-field')
    await expect(columns).toHaveCount(2)
    // A row that is opening or closing (Payload's AnimateHeight).
    const opening = tab.locator('[class*="rah-animating"]')

    // Down: the first link's «Води към», mid-screen.
    await columns.first().getByRole('button', { name: 'Покажи всички' }).first().click()
    const goesTo = columns
      .first()
      .locator('.field-type.select')
      .filter({ has: tab.locator('.field-label', { hasText: 'Води към' }) })
      .first()
    // Once the rows have opened: the page grows while they do.
    await expect(opening).toHaveCount(0)
    await goesTo.evaluate((field) => field.scrollIntoView({ block: 'center' }))
    await goesTo.locator('.rs__control').click()
    let menu = goesTo.locator('.rs__menu')
    await expect(menu.locator('.rs__option')).toHaveText([
      'Страница от сайта',
      'Програма',
      'Курс',
      'Друг адрес',
    ])
    let [control, opened] = await Promise.all([
      goesTo.locator('.rs__control').boundingBox(),
      menu.boundingBox(),
    ])
    expect(opened!.y).toBeGreaterThanOrEqual(control!.y + control!.height - 1)
    expect(await hiddenOptions(menu)).toEqual([])
    await tab.keyboard.press('Escape')

    // Up: a new link at the end of the page; its «Страница» is empty and its list long.
    for (const column of await columns.all())
      await column.getByRole('button', { name: 'Свий всички' }).first().click()
    await columns.last().locator('.array-field__add-row').last().click()
    const pageField = columns
      .last()
      .locator('.array-field__row')
      .last()
      .locator('.field-type.select')
      .filter({ has: tab.locator('.field-label', { hasText: /^Страница/ }) })
      .first()
    await expect(pageField).toContainText('Избери стойност')
    await expect(opening).toHaveCount(0)
    await tab.evaluate(() => window.scrollTo(0, document.scrollingElement!.scrollHeight))
    await pageField.locator('.rs__control').click()
    menu = pageField.locator('.rs__menu')
    await expect(menu.locator('.rs__option').first()).toBeVisible()
    ;[control, opened] = await Promise.all([
      pageField.locator('.rs__control').boundingBox(),
      menu.boundingBox(),
    ])
    expect(opened!.y + opened!.height).toBeLessThanOrEqual(control!.y + 1)
    expect(await hiddenOptions(menu)).toEqual([])
    await tab.keyboard.press('Escape')
    await tab.close()
  }
})

test('lists are named in Bulgarian, and a wrong address gets the admin’s own 404', async ({
  page,
}) => {
  await logIn(page)
  // Every screen's card spans the width beside the menu, 32px around it (the user, 13.11.2026).
  for (const path of [
    '/admin/collections/courses',
    '/admin/collections/news',
    '/admin/collections/prices',
    '/admin/collections/inquiries',
  ]) {
    await page.goto(path)
    const card = await page.locator('[data-admin="card"]').first().boundingBox()
    expect(Math.round(card!.x)).toBe(280 + 32)
    expect(Math.round(card!.x + card!.width)).toBe(1440 - 32)
  }
  // No list says «Item 01» or «Добави Item», whatever the form.
  for (const path of ['/admin/globals/home', '/admin/globals/site', '/admin/globals/contact']) {
    await page.goto(path)
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
    const form = page.locator('form.collection-edit__form')
    await expect(form).not.toContainText(/Item \d|Добави Item|Add /)
  }
  await page.goto('/admin/globals/home')
  await expect(page.getByRole('button', { name: 'Добави карта' })).toBeVisible()
  // The controls that carry a fixed English label in Payload's code are put into Bulgarian.
  await expect(page.locator('[aria-label="Известия"]')).toHaveCount(1)

  await page.goto('/admin/collections/no-such-list')
  await expect(page.getByRole('heading', { name: 'Страницата не е намерена' })).toBeVisible()
  await expect(page.getByText('Няма такава страница в админа.')).toBeVisible()
  await expect(page.getByRole('link', { name: 'Към таблото' })).toBeVisible()
  await expect(page.getByRole('navigation', { name: 'Път' })).toHaveText(
    /Съдържание\s*\/\s*Страницата не е намерена/,
  )
  // Nothing in the menu is marked as open.
  await expect(
    page.getByRole('navigation', { name: 'Съдържание' }).locator('[aria-current="page"]'),
  ).toHaveCount(0)
})

test('exams and certificates have a kind and a «Кога», and empty cells are dashes', async ({
  page,
}) => {
  await logIn(page)
  const content = page.getByRole('navigation', { name: 'Съдържание' })
  await content.getByRole('button', { name: 'Обучения' }).click()
  await content.getByRole('button', { name: 'Езикови курсове' }).click()
  await content.getByRole('link', { name: 'Изпити и сертификати' }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'Изпити и сертификати' })).toBeVisible()
  const table = page.locator('.collection-list table')
  await expect(table.locator('thead')).toContainText('Вид')
  await expect(table.locator('thead')).toContainText('Кога')
  // The two state exams say when they're taken, and have no issuer: a dash, not «<Няма …>».
  const matura = table.locator('tbody tr', { hasText: 'ДЗИ' })
  await expect(matura).toContainText('Държавен изпит')
  await expect(matura).toContainText('12. клас')
  await expect(matura.locator('.cell-issuer')).toHaveText('—')
  await expect(table.locator('tbody tr', { hasText: 'FCE' })).toContainText(
    'Международен сертификат',
  )
  await expect(table).not.toContainText('<Няма')
  // The three kinds an exam can have, in this order. Nothing is saved.
  await page.goto('/admin/collections/certificates/create')
  await page.locator('#field-kind .rs__control').click()
  await expect(page.locator('.rs__option')).toHaveText([
    'Международен сертификат',
    'Държавен изпит',
    'Изпит за валидиране',
  ])

  // The ЦПО's exams are «Изпитни сесии».
  await page.goto('/admin/collections/exams')
  await expect(page.getByRole('heading', { level: 1, name: 'Изпитни сесии' })).toBeVisible()
  await expect(content.getByRole('link', { name: 'Изпитни сесии' })).toHaveAttribute(
    'aria-current',
    'page',
  )
  // A session's results: a deadline and a place, the link kept, all optional (the client,
  // 25.11.2026). Nothing is saved: CI's ЦПО page is checked without exams.
  await page.goto('/admin/collections/exams/create')
  for (const label of [
    'Срок за резултатите',
    'Място на обявяване на резултатите',
    'Резултати (връзка)',
  ])
    await expect(page.locator('label', { hasText: label })).toBeVisible()

  // On the site the card reads as before: «12. клас» on its first line.
  await page.goto('/language-education/language-education-for-students/bulgarian-language')
  const card = page.getByRole('article').filter({ hasText: 'Държавен зрелостен изпит по БЕЛ' })
  await expect(card.locator('p').first()).toHaveText('12. клас')
})

test('a global sits where its page is on the site', async ({ page }) => {
  await logIn(page)
  const content = page.getByRole('navigation', { name: 'Съдържание' })
  await content.getByRole('button', { name: 'Сайт' }).click()
  await content.getByRole('link', { name: 'Навигация' }).click()
  await expect(page).toHaveURL(/\/admin\/globals\/navigation/)
  await expect(page.getByRole('heading', { level: 1, name: 'Навигация' })).toBeVisible()
  await expect(page.getByRole('navigation', { name: 'Път' })).toHaveText(/Сайт\s*\/\s*Навигация/)
  await expect(content.getByRole('link', { name: 'Навигация' })).toHaveAttribute(
    'aria-current',
    'page',
  )
})

test('the top bar links to the site and opens the account menu, without a language switch', async ({
  page,
}) => {
  await logIn(page)
  await page.goto('/admin/globals/home')
  // No БГ / EN switch: the content is edited in Bulgarian until the English site exists.
  await expect(page.getByRole('group', { name: 'Език на съдържанието' })).toHaveCount(0)

  await expect(page.getByRole('link', { name: /Виж сайта/ })).toHaveAttribute('target', '_blank')
  const avatar = page.getByRole('button', { name: /^Профил:/ })
  await avatar.click()
  await expect(avatar).toHaveAttribute('aria-expanded', 'true')
  await expect(page.getByRole('link', { name: 'Профил', exact: true })).toHaveAttribute(
    'href',
    '/admin/account',
  )
  await page.keyboard.press('Escape')
  await expect(avatar).toHaveAttribute('aria-expanded', 'false')
})

test('the shell has no axe violations, with a branch open', async ({ page }) => {
  await logIn(page)
  await page.goto('/admin/collections/courses?where[category][equals]=languages')
  await expect(page.getByRole('navigation', { name: 'Раздел' })).toBeVisible()
  expect(await axe(page, ['aside[aria-label="Меню"]', '[data-admin="top"]'])).toEqual([])
})

// The admin at phone width isn't designed (Trello #71–#74). Until it is (v0.85.0): below 1024px
// the sidebar is a drawer behind «Меню», and no screen scrolls sideways.
test('below 1024px the menu is a drawer, and no screen is wider than a phone', async ({ page }) => {
  await logIn(page)
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto('/admin')
  const sidebar = page.getByRole('complementary', { name: 'Меню' })
  const menu = page.getByRole('button', { name: /^Меню/ })
  await expect(sidebar).toBeHidden()

  await menu.click()
  await expect(menu).toHaveAttribute('aria-expanded', 'true')
  await expect(sidebar).toBeVisible()
  await expect(page.getByRole('button', { name: 'Затвори менюто' })).toBeFocused()
  // The rest of the admin is out of reach while it's open.
  await expect(page.locator('.template-default__wrap')).toHaveAttribute('inert', '')
  expect(await axe(page, ['aside[aria-label="Меню"]'])).toEqual([])
  await page.keyboard.press('Escape')
  await expect(sidebar).toBeHidden()
  await expect(menu).toBeFocused()
  await expect(page.locator('.template-default__wrap')).not.toHaveAttribute('inert')

  // A link in it opens its screen and closes it.
  await menu.click()
  await sidebar.getByRole('link', { name: 'Новини', exact: true }).click()
  await expect(page).toHaveURL(/\/admin\/collections\/news/)
  await expect(sidebar).toBeHidden()
  expect(await axe(page, ['[data-admin="top"]'])).toEqual([])

  const screens = [
    '/admin',
    '/admin/collections/inquiries?status=all',
    '/admin/collections/courses',
    '/admin/collections/news',
    '/admin/collections/prices',
    '/admin/collections/certificates',
    '/admin/globals/home',
    '/admin/account',
  ]
  for (const width of [390, 768]) {
    await page.setViewportSize({ width, height: 844 })
    for (const path of screens) {
      await page.goto(path)
      await expect(page.locator('[data-admin="top"]')).toBeVisible()
      const wider = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)
      expect(wider, `${path} at ${width}px`).toBeLessThanOrEqual(0)
    }
  }

  // Wider, the sidebar is back beside the screen and «Меню» is gone.
  await page.setViewportSize({ width: 1024, height: 844 })
  await expect(sidebar).toBeVisible()
  await expect(menu).toBeHidden()
})

// A Word file Payload takes for one: its list of parts names the main document.
const docx = (extra: { name: string; data: string }[] = [], document = '<w:document/>') =>
  zip([
    {
      name: '[Content_Types].xml',
      data: `<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Override PartName="/word/document.xml" ContentType="${docxType}.main+xml"/></Types>`,
    },
    { name: 'word/document.xml', data: document },
    ...extra,
  ])

// The smallest PDF Payload accepts as one.
const minimalPdf = Buffer.from(
  [
    '%PDF-1.4',
    '1 0 obj<</Type/Catalog/Pages 2 0 R>>endobj',
    '2 0 obj<</Type/Pages/Kids[3 0 R]/Count 1>>endobj',
    '3 0 obj<</Type/Page/Parent 2 0 R/MediaBox[0 0 10 10]>>endobj',
    'xref',
    '0 1',
    '0000000000 65535 f ',
    'trailer<</Root 1 0 R>>',
    'startxref',
    '0',
    '%%EOF',
  ].join('\n'),
)

// A visitor's upload from the wizard to the office (v0.24.1): stored under a random name, shown
// with the name it came with, and served to signed-in staff as a download only.
test('a visitor’s file reaches staff under a random name, as a download only', async ({ page }) => {
  test.skip(!ready, 'The database already has accounts.')
  await page.goto('/contact-us?tema=prevodi')
  // No stored consent in this file: the banner would cover the wizard's buttons.
  await page
    .getByRole('button', { name: 'Само задължителни' })
    .click({ timeout: 8000 })
    .catch(() => undefined)

  // Without translation languages in the CMS the pair is two text fields.
  await page.getByLabel('От', { exact: true }).fill('Английски')
  await page.getByLabel('На', { exact: true }).fill('Български')
  await page
    .getByRole('radiogroup', { name: 'Офис' })
    .or(page.getByRole('group', { name: 'Офис' }))
    .getByRole('radio')
    .first()
    .check({ force: true })
  await page
    .locator('input[type="file"]')
    .first()
    .setInputFiles([
      { name: '../dogovor.pdf.html', mimeType: 'application/pdf', buffer: minimalPdf },
    ])
  await page.getByRole('button', { name: 'Напред' }).click()
  await page.getByLabel('Име', { exact: true }).fill('Тестов посетител')
  await page.getByLabel('Имейл', { exact: true }).fill('test@example.com')
  await page.getByRole('checkbox', { name: /Съгласен съм/ }).check()
  // The server ignores anything sent within 3 s of opening the wizard.
  await page.waitForTimeout(3100)
  await page.getByRole('button', { name: 'Изпрати' }).click()
  await expect(page.getByRole('heading', { name: 'Благодарим!' })).toBeVisible()

  // Not signed in: no list, no file.
  expect((await page.request.get('/api/inquiry-files')).status()).toBe(403)

  await logIn(page)
  const list = await page.request.get(
    '/api/inquiry-files?limit=1&sort=-createdAt&where[originalName][equals]=dogovor.pdf.html',
  )
  const [file] = ((await list.json()) as { docs: Record<string, string>[] }).docs
  expect(file!.filename).toMatch(/^[0-9a-f-]{36}\.pdf$/)
  expect(file!.originalName).toBe('dogovor.pdf.html')

  const download = await page.request.get(file!.url!)
  expect(download.status()).toBe(200)
  expect(download.headers()).toMatchObject({
    'content-type': 'application/pdf',
    'content-disposition': 'attachment',
    'content-security-policy': "default-src 'none'; sandbox",
    'x-content-type-options': 'nosniff',
    'cache-control': 'private, no-store',
  })

  // The open inquiry lists the file as a download («Преброй страниците» was removed in v0.90.0).
  const inquiries = await page.request.get('/api/inquiries?limit=1&sort=-createdAt&depth=0')
  const [inquiry] = ((await inquiries.json()) as { docs: { id: number }[] }).docs
  await page.goto(`/admin/collections/inquiries?status=all&id=${inquiry!.id}`)
  const files = page.locator('section', { has: page.getByRole('heading', { name: 'Файлове' }) })
  // Saved with the extension of its checked type, never the one the visitor typed (H2).
  await expect(files.getByRole('link', { name: 'dogovor.pdf.html' })).toHaveAttribute(
    'download',
    'dogovor.pdf.pdf',
  )
  await expect(files.getByRole('button')).toHaveCount(0)

  // The list and the open inquiry side by side (a production build once stacked them, v0.85.0).
  const inquiryList = page.getByRole('navigation', { name: 'Запитвания' })
  const listBox = await inquiryList.boundingBox()
  const detailBox = await page.locator('article[aria-labelledby="inquiry-name"]').boundingBox()
  expect(detailBox!.x).toBeGreaterThanOrEqual(listBox!.x + listBox!.width - 1)
  expect(detailBox!.y).toBeLessThan(listBox!.y + 1)

  // Below 1024px the card shows the open inquiry or the list, not both.
  await page.setViewportSize({ width: 390, height: 844 })
  const back = page.getByRole('link', { name: 'Към списъка' })
  await expect(inquiryList).toBeHidden()
  await expect(files).toBeVisible()
  await back.click()
  await expect(page).not.toHaveURL(/[?&]id=/)
  await expect(inquiryList).toBeVisible()
  await expect(back).toBeHidden()
  await page.setViewportSize({ width: 1440, height: 960 })
  await page.goto(`/admin/collections/inquiries?status=all&id=${inquiry!.id}`)

  // «Изтрий запитването» (the user, 09.12.2026): an administrator deletes it after confirming,
  // and its files go with it. «Отказ» first: nothing happens.
  const storage = page.locator('section', {
    has: page.getByRole('heading', { name: 'Съхранение' }),
  })
  await storage.getByRole('button', { name: 'Изтрий запитването' }).click()
  await expect(storage.getByText(/ще бъдат изтрити завинаги/)).toBeVisible()
  await storage.getByRole('button', { name: 'Отказ' }).click()
  await expect(storage.getByRole('button', { name: 'Да, изтрий' })).toHaveCount(0)
  expect((await page.request.get(`/api/inquiries/${inquiry!.id}`)).status()).toBe(200)

  await storage.getByRole('button', { name: 'Изтрий запитването' }).click()
  await storage.getByRole('button', { name: 'Да, изтрий' }).click()
  await expect(page).not.toHaveURL(/[?&]id=/)
  await expect(page.getByText('Изберете запитване от списъка.')).toBeVisible()
  expect((await page.request.get(`/api/inquiries/${inquiry!.id}`)).status()).toBe(404)
  // The file's record is gone, and its address serves nothing. (Signed in, Payload answers a
  // missing file with an error rather than «not found»; either way it isn't the document.)
  expect((await page.request.get(`/api/inquiry-files/${file!.id}`)).status()).toBe(404)
  expect((await page.request.get(file!.url!)).status()).toBeGreaterThanOrEqual(400)
})

// «Файлове» (v0.29.0, hardened in v0.29.1): staff upload a document and get the address to link
// to from a text. The address works for a visitor; the list doesn't; what isn't a plain document
// is refused; and Payload's API doesn't read a large form from someone who isn't signed in.
test('a file uploaded in «Файлове» gets an address a visitor can open', async ({
  page,
  browser,
}) => {
  await logIn(page)
  await page.goto('/admin/collections/files/create')
  // No fetching a file from an address.
  await expect(page.getByRole('button', { name: /URL/ })).toHaveCount(0)
  // A name that isn't the type's, in Cyrillic.
  await page
    .locator('input[type="file"]')
    .setInputFiles({ name: 'Правилник.html', mimeType: 'application/pdf', buffer: minimalPdf })
  await page.getByLabel('Име', { exact: false }).first().fill('Тестов правилник')
  await page.getByRole('button', { name: 'Запази' }).click()

  const address = page.locator('code', { hasText: '/api/files/file/' })
  await expect(address).toBeVisible()
  const href = (await address.textContent())!.trim()
  expect(href).toMatch(/^\/api\/files\/file\/pravilnik-[0-9a-f]{32}\.pdf$/)
  await expect(page.getByRole('button', { name: 'Копирай адреса' })).toBeVisible()

  const upload = (name: string, mimeType: string, buffer: Buffer, request = page.request) =>
    request.post('/api/files', {
      multipart: { _payload: JSON.stringify({ title: name }), file: { name, mimeType, buffer } },
    })
  const pdf = 'application/pdf'

  // A visitor, not signed in: the file, but not the list, and no upload.
  const visitor = await browser.newContext()
  const file = await visitor.request.get(href)
  expect(file.status()).toBe(200)
  expect(file.headers()).toMatchObject({
    'content-type': pdf,
    'content-disposition': 'inline',
    'content-security-policy': "default-src 'none'; frame-ancestors 'none'",
    'x-content-type-options': 'nosniff',
  })
  expect((await visitor.request.get('/api/files')).status()).toBe(403)
  expect((await upload('a.pdf', pdf, minimalPdf, visitor.request)).status()).toBe(403)
  // A large form without a session never reaches Payload; nor with a made-up one.
  const large = Buffer.concat([minimalPdf, Buffer.alloc(200 * 1024, 0x20)])
  expect((await upload('a.pdf', pdf, large, visitor.request)).status()).toBe(401)
  // Unsigned, built here so no token is written in the repository.
  const part = (value: object) => Buffer.from(JSON.stringify(value)).toString('base64url')
  const unsigned = `${part({ alg: 'none' })}.${part({ id: 1, exp: 9999999999 })}.`
  const forged = await visitor.request.post('/api/files', {
    headers: { cookie: `payload-token=${unsigned}` },
    multipart: { _payload: '{}', file: { name: 'a.pdf', mimeType: pdf, buffer: large } },
  })
  expect(forged.status()).toBe(401)
  await visitor.close()

  // Signed in. A web page named as a PDF; a PDF that runs a script; a picture; too large a file.
  expect((await upload('page.pdf', pdf, Buffer.from('<html></html>'))).status()).toBe(400)
  const script = Buffer.from(
    minimalPdf.toString().replace('/Type/Catalog', '/Type/Catalog/OpenAction<</S/JavaScript>>'),
  )
  expect((await upload('script.pdf', pdf, script)).status()).toBe(400)
  const png = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])
  expect((await upload('photo.pdf', pdf, png)).status()).toBe(400)
  expect((await upload('big.pdf', pdf, Buffer.alloc(22 * 1024 * 1024, 0x20))).status()).toBe(413)

  // A file larger than the proxy's default copy of a body (10 MB) arrives whole.
  const padded = Buffer.from(
    minimalPdf.toString().replace('%PDF-1.4\n', `%PDF-1.4\n%${'a'.repeat(12 * 1024 * 1024)}\n`),
  )
  const stored = await upload('golyam.pdf', pdf, padded)
  expect(stored.status()).toBe(201)
  const { doc } = (await stored.json()) as { doc: { filesize: number; uploadedBy: unknown } }
  expect(doc.filesize).toBe(padded.length)
  expect(doc.uploadedBy).toBeTruthy()

  // A Word file is only ever a download.
  const word = await upload('Договор.docx', docxType, docx())
  expect(word.status()).toBe(201)
  const { doc: wordDoc } = (await word.json()) as { doc: { url: string; filename: string } }
  expect(wordDoc.filename).toMatch(/^dogovor-[0-9a-f]{32}\.docx$/)
  expect((await page.request.get(wordDoc.url)).headers()).toMatchObject({
    'content-disposition': 'attachment',
    'content-security-policy': "default-src 'none'; sandbox",
  })
  // With macros: refused.
  const macros = docx([{ name: 'word/vbaProject.bin', data: 'x' }])
  expect((await upload('macro.docx', docxType, macros)).status()).toBe(400)
})

// The text editor's link dialog (v0.29.2): the address field opens empty, so an address pasted
// from «Файлове» isn't glued to a pre-written «https://», and it's kept as typed.
test('a link in a text starts with an empty address and keeps the one typed', async ({ page }) => {
  await logIn(page)
  await page.goto('/admin/collections/news/create')
  const editor = page.locator('[contenteditable="true"]').first()
  await editor.click()
  await page.keyboard.type('Правилник')
  await page.keyboard.press('ControlOrMeta+A')
  await page.locator('.toolbar-popup__button-link').first().click()

  // The field's label isn't tied to it in Payload's dialog; its hint is.
  const address = page.getByRole('dialog').getByPlaceholder(/Файлове/)
  await expect(address).toHaveValue('')
  await address.fill('/api/files/file/pravilnik-1a2b3c4d.pdf')
  await page.getByRole('button', { name: 'Запази промените' }).click()
  await expect(editor.locator('a')).toHaveAttribute(
    'href',
    '/api/files/file/pravilnik-1a2b3c4d.pdf',
  )
})

// Trello #36: a project added in «За нас › Проекти» shows once it's published, with nothing to
// pick in the About global; a draft doesn't. Since #37 About shows the first two and the Projects
// page all of them, so the new one is looked for there.
test('a published project shows on the Projects page, a draft doesn’t', async ({
  page,
  browser,
}) => {
  await logIn(page)
  const title = 'Тестов проект E2E'
  const created = await page.request.post('/api/funded-projects?locale=bg', {
    data: { title, goals: [{ goal: 'Тестова цел' }], _status: 'draft' },
  })
  expect(created.ok()).toBe(true)
  const { doc } = (await created.json()) as { doc: { id: number } }
  const visitor = await browser.newContext()
  const projects = await visitor.newPage()
  try {
    await projects.goto(routes.projects())
    await expect(projects.getByRole('heading', { name: title })).toHaveCount(0)

    const published = await page.request.patch(`/api/funded-projects/${doc.id}?locale=bg`, {
      data: { _status: 'published' },
    })
    expect(published.ok()).toBe(true)
    await projects.goto(routes.projects())
    const section = projects.locator('#tekushti')
    await expect(section.getByRole('heading', { name: title })).toBeAttached()
    // Last, after the seeded projects: a new project joins the end of the list's order.
    await expect(section.getByRole('heading', { level: 3 }).last()).toHaveText(title)
  } finally {
    await visitor.close()
    await page.request.delete(`/api/funded-projects/${doc.id}`)
  }
})

// v0.88.0, the client: «като сложа лого на единия проект излиза и на съседния същото лого». A file
// used in two places says so where it opens, from the logo field, and keeps its file.
test('a file used by two projects says where it is, and keeps its file', async ({ page }) => {
  await logIn(page)
  const png = Buffer.from(
    'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==',
    'base64',
  )
  const file = (name: string) => ({ name, mimeType: 'image/png', buffer: png })
  const uploaded = await page.request.post('/api/media?locale=bg', {
    multipart: {
      _payload: JSON.stringify({ alt: 'Тестова лента E2E', kind: 'logo' }),
      file: file('e2e-strip.png'),
    },
  })
  expect(uploaded.ok()).toBe(true)
  const { doc: logo } = (await uploaded.json()) as { doc: { id: number; filename: string } }
  const projects: number[] = []
  try {
    for (const title of ['Тестов проект E2E А', 'Тестов проект E2E Б']) {
      const created = await page.request.post('/api/funded-projects?locale=bg', {
        data: { title, logoStrip: logo.id, _status: 'draft' },
      })
      expect(created.ok()).toBe(true)
      projects.push(((await created.json()) as { doc: { id: number } }).doc.id)
    }

    await page.goto(`/admin/collections/funded-projects/${projects[0]}`)
    // Payload's pencil beside the chosen file, which has no name of its own.
    await page.locator('.upload-relationship-details__edit').first().click()
    const note = page.getByRole('note').filter({ hasText: 'Този файл се използва на 2 места' })
    await expect(note).toBeVisible()
    await expect(note.getByRole('link')).toHaveText([
      'Проект «Тестов проект E2E А»',
      'Проект «Тестов проект E2E Б»',
    ])
    await expect(note).toContainText('Файлът не може да се смени оттук')
    await axe(page, ['[role="note"]'])

    // A new file, as the drawer sends it, is refused, and the old one stays.
    const replaced = await page.request.patch(`/api/media/${logo.id}`, {
      multipart: { _payload: '{}', file: file('e2e-other.png') },
    })
    expect(replaced.status()).toBe(400)
    const { errors } = (await replaced.json()) as { errors: { message: string }[] }
    expect(errors[0]?.message).toContain('Нов файл тук ще смени картинката навсякъде')
    const kept = (await (await page.request.get(`/api/media/${logo.id}`)).json()) as {
      filename: string
    }
    expect(kept.filename).toBe(logo.filename)
  } finally {
    for (const id of projects) await page.request.delete(`/api/funded-projects/${id}`)
    await page.request.delete(`/api/media/${logo.id}`)
  }
})

// Trello #28: «Скрий…» offers both ways of switching a course off; either applies at once.
test('a course is switched off from its row: with its notice, or altogether', async ({
  page,
  browser,
}) => {
  await logIn(page)
  const title = 'Тестов курс E2E'
  const slug = 'testov-kurs-e2e'
  const created = await page.request.post('/api/courses?locale=bg', {
    data: { title, slug, category: 'languages', topic: 'english', _status: 'published' },
  })
  expect(created.ok()).toBe(true)
  const { doc } = (await created.json()) as { doc: { id: number } }
  const start = new Date(Date.now() + 30 * 86_400_000).toISOString()
  expect((await page.request.post('/api/groups', { data: { course: doc.id, start } })).ok()).toBe(
    true,
  )
  const visitor = await browser.newContext()
  const site = await visitor.newPage()
  try {
    await site.goto('/courses')
    await expect(site.getByText(title)).toBeVisible()

    await page.goto('/admin/collections/courses')
    const row = page.getByRole('row').filter({ hasText: title })
    await row.getByRole('button', { name: `Скрий: ${title}` }).click()
    const dialog = page.getByRole('dialog', { name: 'Скриване на курса' })
    await expect(dialog.getByRole('radio')).toHaveCount(2)
    await expect(dialog.getByRole('radio', { name: /Остави страницата с бележка/ })).toBeChecked()
    expect(await axe(page, ['dialog[open]'])).toEqual([])
    await dialog.getByRole('button', { name: 'Скрий', exact: true }).click()
    await expect(dialog).toBeHidden()
    await expect(row.getByText('Не се провежда', { exact: true })).toBeVisible()

    await site.goto('/courses')
    await expect(site.getByText(title)).toHaveCount(0)
    const response = await site.goto(`/courses/${slug}`)
    expect(response?.status()).toBe(200)
    await expect(site.getByText('В момента не се провежда').first()).toBeVisible()
    await expect(site.locator('meta[name="robots"]')).toHaveAttribute('content', 'noindex, follow')
    await expect(
      site.getByRole('link', { name: 'Уведоми ме за следващия курс' }).first(),
    ).toBeVisible()
    // The notice with the «Уведоми ме» form, where that button scrolls to (Trello #55).
    const notice = site.getByRole('region', { name: 'В момента не се провежда' })
    await expect(notice.getByRole('button', { name: 'Уведоми ме' })).toBeVisible()
    await expect(notice.locator('input[name="target"]')).toHaveValue(`course:${slug}`)

    await row.getByRole('button', { name: `Покажи отново: ${title}` }).click()
    await expect(row.getByText('Не се провежда', { exact: true })).toHaveCount(0)
    await row.getByRole('button', { name: `Скрий: ${title}` }).click()
    await dialog.getByRole('radio', { name: /Скрий напълно/ }).check()
    await dialog.getByRole('button', { name: 'Скрий', exact: true }).click()
    await expect(row.getByText('Скрит', { exact: true })).toBeVisible()
    expect((await site.goto(`/courses/${slug}`))?.status()).toBe(404)
  } finally {
    await visitor.close()
    await page.request.delete(`/api/courses/${doc.id}`)
  }
})

// Trello #27: a profession's course picks one of its profession's degrees, and its scope as two
// radio cards that fill in the document; the professions list shows its courses.
test('a profession’s course takes one of its degrees, and its scope fills in «Документ»', async ({
  page,
}) => {
  await logIn(page)
  const found = await page.request.get(
    '/api/professions?where[code][equals]=081105&depth=0&draft=true&limit=1',
  )
  const profession = ((await found.json()) as { docs: { id: number }[] }).docs[0]
  expect(profession).toBeTruthy()
  // An obviously fake course, a draft (drafts aren't validated), removed again at the end.
  const created = await page.request.post('/api/courses?locale=bg&draft=true', {
    data: {
      title: 'Тестов курс E2E',
      category: 'farmers',
      topic: 'farming',
      profession: profession.id,
      _status: 'draft',
    },
  })
  expect(created.ok()).toBe(true)
  const { doc } = (await created.json()) as { doc: { id: number } }
  try {
    await page.goto(`/admin/collections/courses/${doc.id}`)
    const tabs = page.locator('.tabs-field__tabs').getByRole('button')
    await expect(tabs).toHaveText(['Съдържание', 'Учебна програма', 'Групи', 'Цени', 'SEO и адрес'])

    // «Степен» offers only the profession's degrees (081105: II and III).
    await page.locator('#field-degree .rs__control').click()
    await expect(page.locator('.rs__option')).toHaveText(['II степен', 'III степен'])
    await page.getByRole('option', { name: 'II степен', exact: true }).click()

    const scope = page.getByRole('group', { name: 'Обхват' })
    await expect(scope.getByRole('radio')).toHaveCount(2)
    await scope.getByRole('radio', { name: /Част от професията/ }).check()
    await expect(page.locator('#field-document')).toHaveValue(
      'Удостоверение за професионално обучение',
    )
    await scope.getByRole('radio', { name: /Цяла професия/ }).check()
    await expect(page.locator('#field-document')).toHaveValue(
      'Свидетелство за професионална квалификация',
    )
    // The scope's cards (Payload's own select has its own axe findings, as everywhere).
    expect(await axe(page, ['fieldset:has(input[name="scope"])'])).toEqual([])
    await page.screenshot({ path: 'test-results/profession-course-form.png', fullPage: false })

    await tabs.nth(1).click()
    await page.getByLabel('Общо учебни часове').fill('150')
    await page.getByLabel('Теория').fill('70')
    await page.getByLabel('Практика').fill('70')
    await expect(
      page.getByText('Теорията и практиката са общо 140 ч., а курсът 150 ч.'),
    ).toBeVisible()
    await page.getByLabel('Практика').fill('80')
    await expect(page.getByText(/Теорията и практиката са общо/)).toHaveCount(0)

    await page.getByRole('button', { name: 'Запази чернова' }).click()
    await expect(page.getByText(/успешно/i).first()).toBeVisible()
    await page.goto('/admin/collections/professions?limit=50')
    const row = page.getByRole('row').filter({ hasText: 'Агроекология и растителна защита' })
    await expect(row).toContainText('Тестов курс E2E')
    await expect(row).toContainText('Цяла')
    await expect(row).toContainText('150 ч.')
  } finally {
    await page.request.delete(`/api/courses/${doc.id}`)
  }
})

// v0.93.0: a profession's code is picked from НАПОО's list, searched by name, and its direction
// follows from it on save (read-only). An obviously fake profession, removed again at the end.
test('a profession’s code is picked from НАПОО’s list, and its direction follows', async ({
  page,
}) => {
  await logIn(page)
  const made = await page.request.post('/api/professions?locale=bg&draft=true', {
    data: {
      _status: 'draft',
      directionCode: '999',
      directionName: 'Тестово направление',
      name: 'Тестова професия НАПОО',
      code: '021103',
      slug: 'testova-profesia-napoo',
      degrees: [{ degree: 'II' }],
    },
  })
  expect(made.ok()).toBe(true)
  const { doc } = (await made.json()) as { doc: { id: number } }
  try {
    await page.goto(`/admin/collections/professions/${doc.id}`)
    await expect(page.locator('#field-code')).toContainText('021103 Рекламна графика')
    await expect(page.locator('#field-directionCode')).toHaveValue('021')
    await expect(page.locator('#field-directionCode')).toBeDisabled()
    await expect(page.locator('#field-directionName')).toHaveValue('Изкуства')

    // Searched by a part of the name: one choice, with its code.
    await page.locator('#field-code .rs__control').click()
    await page.keyboard.type('Библиотек')
    await expect(page.locator('.rs__option')).toHaveText(['032201 Библиотекознание'])
    await page.locator('.rs__option').click()
    await page.getByRole('button', { name: 'Запази чернова' }).click()
    await expect(page.getByText(/успешно/i).first()).toBeVisible()
    await page.reload()
    await expect(page.locator('#field-directionCode')).toHaveValue('032')
    await expect(page.locator('#field-directionName')).toHaveValue('Информация и архивистика')

    // The client's code that isn't in the list says so.
    await page.locator('#field-code .rs__control').click()
    await page.keyboard.type('101103')
    await expect(page.locator('.rs__option')).toHaveText([
      '101103 Хотелиерство (не е в списъка на НАПОО)',
    ])
  } finally {
    await page.request.delete(`/api/professions/${doc.id}`)
  }
})

// «Чакащи известие» (Trello #55): the e-mails left through «Уведоми ме», reached from
// «Запитвания». Staff only; the public API's side is in notify.spec.ts.
test('the notify list opens from the inquiries and keeps its place in the menu', async ({
  page,
}) => {
  await logIn(page)
  await page.goto('/admin/collections/inquiries')
  await page.getByRole('link', { name: 'Чакащи известие' }).click()

  await expect(page).toHaveURL(/\/admin\/collections\/notify-requests/)
  await expect(page.getByRole('heading', { level: 1, name: 'Чакащи известие' })).toBeVisible()
  await expect(page.getByText('Сайтът не изпраща нищо сам')).toBeVisible()
  // Nobody adds a row by hand: only the form's server action does.
  await expect(page.getByRole('link', { name: /Създай|Добави|Create/ })).toHaveCount(0)
})

// Trello #61: every course can be hidden; its profession only once all its courses are. The
// control says why it is disabled, and the server refuses it too.
test('a profession can be hidden only once all its courses are', async ({ page, browser }) => {
  await logIn(page)
  const name = 'Тестова професия E2E'
  const slug = 'testova-profesia-e2e'
  const made = await page.request.post('/api/professions?locale=bg', {
    data: {
      _status: 'published',
      directionCode: '999',
      directionName: 'Тестово направление',
      name,
      code: '021102',
      slug,
      degrees: [{ degree: 'II' }],
    },
  })
  expect(made.ok()).toBe(true)
  const profession = ((await made.json()) as { doc: { id: number } }).doc.id
  const courses: number[] = []
  for (const title of ['Тестов курс E2E А', 'Тестов курс E2E Б']) {
    const created = await page.request.post('/api/courses?locale=bg', {
      data: {
        title,
        category: 'vocational',
        topic: 'professional',
        profession,
        degree: 'II',
        scope: 'part',
        _status: 'published',
      },
    })
    expect(created.ok(), await created.text()).toBe(true)
    courses.push(((await created.json()) as { doc: { id: number } }).doc.id)
  }
  const hide = (collection: string, id: number, availability: string) =>
    page.request.post(`/api/${collection}/${id}/availability`, { data: { availability } })
  const visitor = await browser.newContext()
  const site = await visitor.newPage()
  const address = `/professional-education/professions-and-specialty/${slug}`
  try {
    await site.goto(address)
    await expect(site.getByText('Тестов курс E2E А').first()).toBeVisible()
    await expect(site.getByText('Тестов курс E2E Б').first()).toBeVisible()
    // The degree's courses are Course cards (575:5591, v0.79.0): the degree in the bubble,
    // «Запиши се», and the dashed card after the two.
    const courseCards = site.locator('#kursove').getByRole('article')
    await expect(courseCards).toHaveCount(2)
    await expect(courseCards.first()).toContainText(/степен/i)
    await expect(courseCards.first()).toContainText('Запиши се')
    await expect(
      site.locator('#kursove').getByRole('heading', { name: 'Не намирате подходящ курс?' }),
    ).toBeVisible()

    // Two courses on the site: the profession can't be hidden, in the form or through the API.
    await page.goto(`/admin/collections/professions/${profession}`)
    const hideButton = page.getByRole('button', { name: 'Скрий…' })
    await expect(hideButton).toBeDisabled()
    await expect(
      page.getByText(/Не може да се скрие, докато на сайта се показват 2 курса/),
    ).toBeVisible()
    expect((await hide('professions', profession, 'hidden')).status()).toBe(409)

    // One hidden: one card left, and still not allowed.
    expect((await hide('courses', courses[0], 'hidden')).ok()).toBe(true)
    await site.goto(address)
    await expect(site.getByText('Тестов курс E2E А')).toHaveCount(0)
    await expect(site.getByText('Тестов курс E2E Б').first()).toBeVisible()
    expect((await hide('professions', profession, 'hidden')).status()).toBe(409)

    // Both hidden: the page stays with the empty state, and the option is there.
    expect((await hide('courses', courses[1], 'hidden')).ok()).toBe(true)
    await site.goto(address)
    await expect(site.getByText('Тестов курс E2E Б')).toHaveCount(0)
    await expect(site.getByRole('heading', { level: 1 })).toContainText(name)
    await page.reload()
    await expect(hideButton).toBeEnabled()
    await hideButton.click()
    const dialog = page.getByRole('dialog', { name: 'Скриване на професията' })
    await dialog.getByRole('radio', { name: /Скрий напълно/ }).check()
    await dialog.getByRole('button', { name: 'Скрий', exact: true }).click()
    await expect(dialog).toBeHidden()

    // Hidden: no page, not in the sitemap or the search.
    expect((await site.goto(address))?.status()).toBe(404)
    expect(await (await site.request.get('/sitemap.xml')).text()).not.toContain(slug)
    await site.goto(routes.search(name))
    await expect(site.getByRole('link', { name })).toHaveCount(0)

    // A course shown again doesn't bring the profession back; «Покажи отново» does.
    expect((await hide('courses', courses[1], 'running')).ok()).toBe(true)
    expect((await site.goto(address))?.status()).toBe(404)
    await page.getByRole('button', { name: 'Покажи отново' }).click()
    await expect(page.getByRole('button', { name: 'Скрий…' })).toBeVisible()
    expect((await site.goto(address))?.status()).toBe(200)
  } finally {
    await visitor.close()
    for (const id of courses) await page.request.delete(`/api/courses/${id}`)
    await page.request.delete(`/api/professions/${profession}`)
  }
})
