import AxeBuilder from '@axe-core/playwright'
import { expect, test, type Page } from '@playwright/test'
import { aboutSections, devRoutes, routes } from '@/lib/routes'

// The Projects page (Trello #37; 567:5250 / 568:4867), from the seeded projects: both are
// current, so «Приключили проекти» is hidden. The carousel's arrows are checked on the dev page,
// where four test cards overflow the row.

test.use({ viewport: { width: 1440, height: 900 }, reducedMotion: 'reduce' })

async function noViolations(page: Page) {
  const { violations } = await new AxeBuilder({ page }).analyze()
  expect(violations.map((v) => `${v.id} (${v.nodes.length}): ${v.help}`)).toEqual([])
}

const current = (page: Page) => page.locator('#tekushti')

test('the page lists the published projects, current ones first', async ({ page }) => {
  await page.goto(routes.projects())

  await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
  await expect(current(page).getByRole('heading', { name: 'Текущи проекти' })).toBeVisible()
  await expect(current(page).getByRole('article')).toHaveCount(2)
  await expect(current(page)).toContainText('2 проекта')
  await expect(page.locator('#priklyucheni')).toHaveCount(0)
  // Two cards fit beside each other: no arrows, no progress.
  await expect(current(page).getByRole('button', { name: 'Следващи проекти' })).toHaveCount(0)

  const subnav = page.getByRole('navigation', { name: 'Раздели на страницата' })
  await expect(subnav.getByRole('link', { name: 'Проекти' })).toHaveAttribute(
    'aria-current',
    'page',
  )
  await expect(subnav.getByRole('link', { name: 'История' })).toHaveAttribute(
    'href',
    routes.about('history'),
  )
})

test('About shows the first two and links to all of them', async ({ page }) => {
  await page.goto(routes.about('projects'))
  const section = page.locator(`#${aboutSections.projects}`)

  await expect(section.getByRole('article')).toHaveCount(2)
  await section.getByRole('link', { name: 'Виж всички проекти' }).click()
  await expect(page).toHaveURL(routes.projects())
})

test('«Повече за проекта» opens the project in a dialog, and Esc or Back closes it', async ({
  page,
}) => {
  await page.goto(routes.projects())
  const card = current(page).getByRole('article').first()
  const title = (await card.getByRole('heading').textContent())!.trim()
  const more = card.getByRole('link', { name: 'Повече за проекта' })

  await more.click()
  const dialog = page.getByRole('dialog', { name: title })
  await expect(dialog).toBeVisible()
  await expect(page).toHaveURL(/\?proekt=/)
  await expect(dialog.getByRole('button', { name: 'Затвори' })).toBeFocused()
  await noViolations(page)

  await page.keyboard.press('Escape')
  await expect(dialog).toBeHidden()
  await expect(page).toHaveURL(routes.projects())
  await expect(more).toBeFocused()

  await more.click()
  await expect(dialog).toBeVisible()
  await page.goBack()
  await expect(dialog).toBeHidden()
  await expect(page).toHaveURL(routes.projects())
})

test('a link to a project opens its dialog; × closes it', async ({ page }) => {
  await page.goto(routes.projects())
  const href = await current(page)
    .getByRole('link', { name: 'Повече за проекта' })
    .first()
    .getAttribute('href')

  await page.goto(href!)
  const dialog = page.getByRole('dialog')
  await expect(dialog).toBeVisible()
  await dialog.getByRole('button', { name: 'Затвори' }).click()
  await expect(dialog).toBeHidden()
  await expect(page).toHaveURL(routes.projects())
})

test.describe('on a phone', () => {
  test.use({ viewport: { width: 390, height: 844 } })

  test('the dialog is a sheet, axe clean; the row swipes with its progress', async ({ page }) => {
    await page.goto(routes.projects())
    await expect(current(page).getByText('01 / 02')).toBeVisible()
    await current(page).getByRole('link', { name: 'Повече за проекта' }).first().click()
    const dialog = page.getByRole('dialog')
    await expect(dialog).toBeVisible()
    await expect(dialog.getByRole('button', { name: 'Затвори' })).toBeInViewport()
    await noViolations(page)
  })
})

// A goal longer than the card's line on a phone wrapped nowhere and ran past the card (the user,
// 17.12.2026, staging's «55 или 45 уч.часа в компютърен курс»): it wraps inside it.
test('a long goal stays inside its card at 360px', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 800 })
  await page.goto(devRoutes.patterns)
  const card = page.getByRole('article').filter({ hasText: 'Тестов проект А' })
  const box = (await card.boundingBox())!
  const goals = card.getByRole('listitem')
  await expect(goals).toHaveCount(2)
  for (const goal of await goals.all()) {
    const chip = (await goal.boundingBox())!
    expect(chip.x).toBeGreaterThanOrEqual(box.x)
    expect(chip.x + chip.width).toBeLessThanOrEqual(box.x + box.width)
  }
  // The short one stays on one line.
  const short = (await goals.first().boundingBox())!
  expect(short.height).toBeLessThan(40)
})

test.describe('without scripts', () => {
  test.use({ javaScriptEnabled: false })

  test('a link to a project shows it', async ({ page }) => {
    await page.goto(routes.projects())
    const more = current(page).getByRole('link', { name: 'Повече за проекта' }).first()
    await more.click()
    await expect(page).toHaveURL(/\?proekt=/)
    await expect(page.getByRole('dialog')).toBeVisible()
  })
})

test('the carousel’s arrows step through the cards and stop at the ends', async ({ page }) => {
  await page.goto(devRoutes.patterns)
  const carousel = page.locator('#test-carousel')
  const previous = carousel.getByRole('button', { name: 'Предишни проекти' })
  const next = carousel.getByRole('button', { name: 'Следващи проекти' })

  await expect(previous).toBeDisabled()
  await expect(carousel.getByText('01–02 / 04')).toBeVisible()
  await next.click()
  await expect(carousel.getByText('02–03 / 04')).toBeVisible()
  await expect(previous).toBeEnabled()
  await next.click()
  await expect(carousel.getByText('03–04 / 04')).toBeVisible()
  await expect(next).toBeDisabled()
  await expect(carousel.getByText('Показани проекти 3–4 от 4')).toBeAttached()
})
