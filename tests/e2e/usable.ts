import { expect, type Page } from '@playwright/test'

/** The page scrolls and the header takes clicks: no modal is left open over it. */
export async function expectUsable(page: Page) {
  expect(await page.evaluate(() => getComputedStyle(document.documentElement).overflow)).not.toBe(
    'hidden',
  )
  await page.mouse.move(700, 450)
  await page.mouse.wheel(0, 400)
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(0)
  await page
    .getByRole('banner')
    .getByRole('link', { name: 'Евро Алианс, начало' })
    .click({ trial: true, timeout: 2000 })
}
