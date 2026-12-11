import { expect, test } from '@playwright/test'
import { routes } from '@/lib/routes'

// The Translations page (PR 14). Its Page counter (173:378) is gone since v0.24.0: the price
// section lists what the price depends on and sends the visitor to the wizard for a quote.

test.use({ viewport: { width: 1440, height: 900 } })

test('the hero links its sections and the footer links the two lists', async ({ page }) => {
  await page.goto(routes.translations())

  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Преводи и легализация')
  await page.getByRole('link', { name: 'Как се формира цената' }).click()
  await expect(page.locator('#tsena')).toBeInViewport()

  const footer = page.getByRole('contentinfo')
  await expect(footer.getByRole('link', { name: 'Писмени преводи' })).toHaveAttribute(
    'href',
    `${routes.translations()}#pismeni-prevodi`,
  )
  await expect(page.locator('#pismeni-prevodi').getByRole('heading', { level: 2 })).toHaveText(
    'Какво включва всяка тематика',
  )
  await expect(page.locator('#ustni-prevodi').getByRole('heading', { level: 3 })).toHaveCount(4)
})

test('the price section has its factors and no page counter, and the quote opens the wizard', async ({
  page,
}) => {
  await page.goto(routes.translations())
  const price = page.locator('#tsena')

  await expect(price.getByRole('listitem')).toHaveCount(4)
  // The quote slip (Trello #47): the factors as an ordered list, then «Цена … по оферта».
  await expect(price.locator('ol > li').first()).toContainText('Обем')
  await expect(price.getByText('по оферта', { exact: true })).toBeVisible()
  await expect(price.getByRole('heading', { level: 2 })).toHaveText('Цена по оферта')
  await expect(page.getByRole('group', { name: 'Брояч на страници' })).toHaveCount(0)
  await expect(price.locator('textarea, input[type="file"]')).toHaveCount(0)
  await expect(price.getByRole('link', { name: 'Рамков договор?' })).toHaveAttribute(
    'href',
    routes.contact('prevodi'),
  )
  await price.getByRole('link', { name: 'Поискай оферта' }).click()
  await expect(page).toHaveURL(routes.contact('prevodi'))
})

// Trello #48 (800:584): the topics and the kinds of interpreting are two Index cards with every
// row open; they were two accordions.
test('the two lists are open cards of equal height, each with its count', async ({ page }) => {
  await page.goto(routes.translations())
  const topics = page.locator('#pismeni-prevodi')
  const kinds = page.locator('#ustni-prevodi')

  await expect(topics.getByRole('heading', { level: 2 })).toHaveText('Какво включва всяка тематика')
  await expect(topics.locator('ol > li')).toHaveCount(7)
  await expect(topics).toContainText(/7\s*тематики/i)
  await expect(kinds.locator('ol > li')).toHaveCount(4)
  await expect(kinds).toContainText(/4\s*вида/i)
  // Nothing to open: every description is on the page, and there are no buttons.
  await expect(topics.getByText('Епикризи, медицински бележки и други.')).toBeVisible()
  await expect(kinds.getByText(/Превод с изчакване по време на бизнес преговори/)).toBeVisible()
  await expect(topics.getByRole('button')).toHaveCount(0)
  await expect(kinds.getByRole('button')).toHaveCount(0)

  // The note sits at the foot of the shorter card, so both cards end on the same line, and the
  // card has the height for its sticker.
  await expect(kinds.getByText(/За устен превод направете предварителна заявка/)).toBeVisible()
  const [a, b] = await Promise.all([topics.boundingBox(), kinds.boundingBox()])
  expect(Math.abs(a!.y + a!.height - (b!.y + b!.height))).toBeLessThan(1)
  expect(Math.abs(a!.y - b!.y)).toBeLessThan(1)
  await expect(kinds.locator('img')).toBeVisible()

  // On a phone the cards follow each other at their own heights, without the sticker.
  await page.setViewportSize({ width: 390, height: 844 })
  await expect(kinds.locator('img')).toBeHidden()
  const [c, d] = await Promise.all([topics.boundingBox(), kinds.boundingBox()])
  expect(d!.y).toBeGreaterThan(c!.y + c!.height)
  // 44px apart; the bubbles 84px (976:10696, Trello #70), clear of the title.
  expect(Math.round(d!.y - (c!.y + c!.height))).toBe(44)
  for (const [card, count] of [
    [topics, '7'],
    [kinds, '4'],
  ] as const) {
    // Turned −8°, an 84px bubble takes about 95px (a 104px one 117).
    const bubble = (await card.getByText(count, { exact: true }).locator('..').boundingBox())!
    expect(bubble.width).toBeLessThan(100)
    const title = (await card.getByRole('heading', { level: 2 }).boundingBox())!
    expect(title.x + title.width).toBeLessThanOrEqual(bubble.x)
  }
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBe(0)

  // At 360 the price's last line stays one line.
  await page.setViewportSize({ width: 360, height: 800 })
  const price = page.locator('#tsena')
  const label = (await price.getByText('Цена', { exact: true }).boundingBox())!
  const value = (await price.getByText('по оферта', { exact: true }).boundingBox())!
  expect(Math.abs(label.y + label.height / 2 - (value.y + value.height / 2))).toBeLessThan(12)
})
