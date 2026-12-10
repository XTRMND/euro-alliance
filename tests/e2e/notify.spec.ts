import AxeBuilder from '@axe-core/playwright'
import { expect, test, type Locator, type Page } from '@playwright/test'
import { devRoutes, routes } from '@/lib/routes'

// «Уведоми ме» (Notify me 858:1281; Trello #55) in its hosts: the empty state of a programme's
// courses («Педагогически специалисти» has no course in the seeded database), and on the dev
// gallery the ticket's stub of a full course and the notice of a course switched off. The form
// works with and without JavaScript. The security review's points that need a running server are
// here too. Addresses are obviously fake.

const host = (page: Page) => page.locator('#predstoyashti-kursove')
const email = (scope: Locator) => scope.getByLabel('Имейл', { exact: true })
const submit = (scope: Locator) => scope.getByRole('button', { name: 'Уведоми ме' })
const consent = (scope: Locator) => scope.locator('input[name="consent"]')
/** A person takes a few seconds to fill the form in: the page's load time is moved back. */
const asAPerson = (scope: Locator) =>
  scope.locator('input[name="startedAt"]').evaluate((node: HTMLInputElement) => {
    node.value = String(Date.now() - 10_000)
  })
const unique = (name: string) => `test-${name}-${Date.now()}@example.com`

// The form allows five requests per visitor's address in ten minutes. The tests share one
// machine, so each test comes from an address of its own (the test server has no proxy in front
// of it, so it takes the header's word; in production the proxy writes it).
let visitors = 0
const visitor = () =>
  `203.0.113.${(visitors++ % 250) + 1}, 198.51.100.${Math.floor(Math.random() * 250) + 1}`
test.beforeEach(async ({ context }) => {
  await context.setExtraHTTPHeaders({ 'x-forwarded-for': visitor() })
})

for (const javaScriptEnabled of [true, false]) {
  test.describe(`the form ${javaScriptEnabled ? 'with' : 'without'} JavaScript`, () => {
    test.use({ javaScriptEnabled, viewport: { width: 1440, height: 900 } })

    test('is in the empty state, in place of the button, with «Запитване» under it', async ({
      page,
    }) => {
      await page.goto(routes.teachers())
      const card = host(page)

      await expect(email(card)).toBeVisible()
      await expect(email(card)).toHaveAttribute('placeholder', 'name@example.com')
      await expect(submit(card)).toBeVisible()
      await expect(card.getByRole('link', { name: 'Защита на личните данни' })).toHaveAttribute(
        'href',
        routes.privacy(),
      )
      await expect(card.getByRole('link', { name: 'Уведоми ме за следващия курс' })).toHaveCount(0)
      await expect(card.getByRole('link', { name: 'Запитване' })).toBeVisible()
      // The programme comes from the page, never typed.
      await expect(card.locator('input[name="target"]')).toHaveValue(/^program:\d+$/)
    })

    test('says what is wrong at each field and keeps what was typed', async ({ page }) => {
      await page.goto(routes.teachers())
      const card = host(page)

      await email(card).fill('maria@example')
      await submit(card).click()

      await expect(card.getByRole('alert')).toHaveText([
        'Въведете валиден имейл адрес.',
        'Отбележете съгласието, за да ви запишем.',
      ])
      await expect(email(card)).toHaveValue('maria@example')
      await expect(email(card)).toHaveAttribute('aria-invalid', 'true')
      const described = await email(card).getAttribute('aria-describedby')
      await expect(page.locator(`[id="${described}"]`)).toHaveText('Въведете валиден имейл адрес.')
      if (javaScriptEnabled) await expect(email(card)).toBeFocused()
      await expect(page).toHaveURL(routes.teachers())
    })

    test('confirms with the address as text, and the same for an address already there', async ({
      page,
    }) => {
      const address = unique(javaScriptEnabled ? 'js' : 'nojs')
      for (const attempt of ['first', 'again']) {
        await page.goto(routes.teachers())
        const card = host(page)
        await email(card).fill(` ${address.toUpperCase()} `)
        await consent(card).check({ force: true })
        await asAPerson(card)
        await submit(card).click()

        const sent = card.getByRole('status')
        await expect(sent, attempt).toContainText('Записахме ви')
        await expect(sent).toContainText(`Ще ви пишем на ${address}, когато обявим нова група.`)
        await expect(email(card)).toHaveCount(0)
        // The host's own text stays, and «Запитване» with it.
        await expect(card.getByText('В момента няма предстоящи курсове')).toBeVisible()
        await expect(card.getByRole('link', { name: 'Запитване' })).toBeVisible()
        if (javaScriptEnabled) await expect(sent).toBeFocused()
        await expect(page).toHaveURL(routes.teachers())
      }
    })
  })
}

test.describe('hostile input', () => {
  test.use({ viewport: { width: 1440, height: 900 } })

  for (const value of [
    '<script>alert(1)</script>@x.bg',
    '"><img src=x onerror=alert(1)>',
    "' OR 1=1--",
    'test@example.com%0d%0aBcc:other@example.com',
  ]) {
    test(`${value} is refused and shown back as text`, async ({ page }) => {
      const dialogs: string[] = []
      page.on('dialog', (dialog) => {
        dialogs.push(dialog.message())
        void dialog.dismiss()
      })
      await page.goto(routes.teachers())
      const card = host(page)

      await email(card).fill(value)
      await consent(card).check({ force: true })
      await asAPerson(card)
      await submit(card).click()

      await expect(card.getByRole('alert')).toHaveText(['Въведете валиден имейл адрес.'])
      await expect(email(card)).toHaveValue(value)
      await expect(card.locator('img, script')).toHaveCount(0)
      expect(dialogs).toEqual([])
    })
  }

  test('a 10 000-character address is refused', async ({ page }) => {
    await page.goto(routes.teachers())
    const card = host(page)

    await email(card).evaluate((node: HTMLInputElement) => {
      node.removeAttribute('maxlength')
      node.value = `${'a'.repeat(10_000)}@example.com`
    })
    await consent(card).check({ force: true })
    await asAPerson(card)
    await submit(card).click()

    await expect(card.getByRole('status')).toHaveCount(0)
    await expect(card.getByRole('alert').first()).toBeVisible()
  })

  test('a target that isn’t a published course or programme gets the generic error', async ({
    page,
  }) => {
    for (const target of ['program:999999', 'course:test-no-such-course', 'https://example.com/']) {
      await page.goto(routes.teachers())
      const card = host(page)
      await card.locator('input[name="target"]').evaluate((node: HTMLInputElement, value) => {
        node.value = value
      }, target)
      await email(card).fill(unique('target'))
      await consent(card).check({ force: true })
      await asAPerson(card)
      await submit(card).click()

      await expect(card.getByRole('alert'), target).toHaveText([
        'Не успяхме да запишем имейла. Опитайте отново или изпратете запитване.',
      ])
      await expect(card.getByRole('status')).toHaveCount(0)
    }
  })

  test('an extra field (an operator, a redirect) makes the whole request the generic error', async ({
    page,
  }) => {
    for (const name of ['email[$ne]', 'where[email][exists]', 'redirect']) {
      await page.goto(routes.teachers())
      const card = host(page)
      await card.locator('form').evaluate((form: HTMLFormElement, field) => {
        const input = document.createElement('input')
        input.type = 'hidden'
        input.name = field
        input.value = 'https://example.com/'
        form.append(input)
      }, name)
      await email(card).fill(unique('extra'))
      await consent(card).check({ force: true })
      await asAPerson(card)
      await submit(card).click()

      await expect(card.getByRole('alert'), name).toHaveText([
        'Не успяхме да запишем имейла. Опитайте отново или изпратете запитване.',
      ])
      await expect(page).toHaveURL(routes.teachers())
    }
  })
})

test.describe('requests from elsewhere', () => {
  test('a form posted from another site changes nothing', async ({ page, request, baseURL }) => {
    // The form's own body, as the browser would send it without JavaScript.
    await page.goto(routes.teachers())
    const fields = await host(page)
      .locator('form')
      .evaluate((form: HTMLFormElement) =>
        [...new FormData(form).entries()].map(([name, value]) => [name, String(value)]),
      )
    const address = unique('csrf')
    const multipart: Record<string, string> = Object.fromEntries(fields)
    multipart.email = address
    multipart.consent = 'on'
    multipart.startedAt = String(Date.now() - 10_000)

    const from = visitor()
    const response = await request.post(routes.teachers(), {
      multipart,
      headers: { origin: 'https://attacker.example', 'x-forwarded-for': from },
      maxRedirects: 0,
    })
    // The confirmation carries the address; a refused request never echoes it.
    expect(await response.text()).not.toContain(address)

    // The same body from this site is accepted, so the refusal above was the origin's.
    const own = await request.post(routes.teachers(), {
      multipart,
      headers: { origin: new URL(baseURL!).origin, 'x-forwarded-for': from },
    })
    expect(await own.text()).toContain(address)
  })

  test('nothing is stored on GET', async ({ request }) => {
    const response = await request.get(
      `${routes.teachers()}?email=test-get@example.com&consent=on&target=program:1`,
    )
    expect(response.status()).toBe(200)
    expect(await response.text()).not.toContain('test-get@example.com')
  })

  test('the list is closed to the public API', async ({ request }) => {
    const list = await request.get('/api/notify-requests')
    expect([401, 403]).toContain(list.status())
    expect(await list.text()).not.toContain('@example.com')

    const create = await request.post('/api/notify-requests', {
      data: {
        email: 'test-api@example.com',
        targetKey: 'program:1',
        consentAt: new Date().toISOString(),
        consentVersion: 'x',
        status: 'waiting',
      },
    })
    expect([401, 403]).toContain(create.status())

    for (const method of ['patch', 'delete'] as const) {
      const response = await request[method]('/api/notify-requests/1', {
        data: { status: 'notified' },
      })
      expect([401, 403, 404], method).toContain(response.status())
    }

    const graphql = await request.post('/api/graphql', {
      data: { query: '{ NotifyRequests { docs { email } } }' },
    })
    expect(await graphql.text()).not.toContain('@example.com')
    expect((await graphql.json().catch(() => ({}))).data?.NotifyRequests?.docs ?? []).toEqual([])
  })
})

test.describe('abuse', () => {
  test.use({ viewport: { width: 1440, height: 900 } })

  test('a sixth request from one visitor in ten minutes gets the generic error', async ({
    page,
    context,
  }) => {
    await context.setExtraHTTPHeaders({ 'x-forwarded-for': '203.0.113.251' })
    for (let attempt = 1; attempt <= 6; attempt++) {
      await page.goto(routes.teachers())
      const card = host(page)
      await email(card).fill(unique(`limit-${attempt}`))
      await consent(card).check({ force: true })
      await asAPerson(card)
      await submit(card).click()
      if (attempt <= 5) await expect(card.getByRole('status'), `request ${attempt}`).toBeVisible()
      else {
        await expect(card.getByRole('alert')).toHaveText([
          'Не успяхме да запишем имейла. Опитайте отново или изпратете запитване.',
        ])
      }
    }
  })

  test('a bot that fills the hidden field gets the confirmation like anyone else', async ({
    page,
  }) => {
    await page.goto(routes.teachers())
    const card = host(page)
    await card.locator('input[name="website"]').evaluate((node: HTMLInputElement) => {
      node.value = 'https://example.com'
    })
    await email(card).fill(unique('bot'))
    await consent(card).check({ force: true })
    await submit(card).click()
    await expect(card.getByRole('status')).toContainText('Записахме ви')
  })
})

test.describe('the other hosts (dev gallery)', () => {
  test('a full course has the form stacked in its stub; a paused one has the notice', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1440, height: 900 })
    await page.goto(devRoutes.course)

    const stub = page.getByRole('region', { name: 'Няма места', exact: true })
    const field = (await email(stub).boundingBox())!
    const button = (await submit(stub).boundingBox())!
    expect(button.y).toBeGreaterThan(field.y + field.height - 1)
    expect(Math.abs(button.width - field.width)).toBeLessThan(2)
    await expect(stub).toContainText('Няма свободни места')

    const notice = page.getByRole('region', { name: 'В момента не се провежда' })
    await expect(notice).toContainText(
      'Курсът няма група тази година. Оставете имейл и ще ви уведомим, когато обявим следващата.',
    )
    const rowField = (await email(notice).boundingBox())!
    const rowButton = (await submit(notice).boundingBox())!
    expect(Math.abs(rowButton.y - rowField.y)).toBeLessThan(3)
    await expect(notice.getByRole('link', { name: 'Запитване' })).toBeVisible()
  })

  test('the form is a column below 1024px and the pages stay axe clean in every state', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 768, height: 900 })
    await page.goto(routes.teachers())
    const card = host(page)
    const field = (await email(card).boundingBox())!
    const button = (await submit(card).boundingBox())!
    expect(button.y).toBeGreaterThan(field.y + field.height - 1)

    const clean = async () => {
      // Not while a request is on its way: the sending state dims the form on purpose, for a moment.
      await expect(card.locator('form[aria-busy="true"]')).toHaveCount(0)
      // Nor while the section is still fading in as it comes into view.
      await page.evaluate(() =>
        Promise.all(
          document
            .getAnimations()
            .filter((a) => a.effect?.getComputedTiming().iterations !== Infinity)
            .map((a) => a.finished.catch(() => undefined)),
        ),
      )
      const { violations } = await new AxeBuilder({ page })
        .include('#predstoyashti-kursove')
        .analyze()
      expect(violations.map((v) => `${v.id}: ${v.help}`)).toEqual([])
    }
    await clean()
    await submit(card).click()
    await expect(card.getByRole('alert').first()).toBeVisible()
    await clean()
    await email(card).fill(unique('axe'))
    await consent(card).check({ force: true })
    await asAPerson(card)
    await submit(card).click()
    await expect(card.getByRole('status')).toBeVisible()
    await clean()
  })
})
