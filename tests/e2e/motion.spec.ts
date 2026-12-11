import { type Page, expect, test } from '@playwright/test'
import { routes } from '@/lib/routes'

// The motion pass's state changes (Trello #46, step 4; docs/motion.md § 13): what opens fades in
// once, and nothing does with reduced motion.

/** The names of the CSS animations on the elements matching `selector`. */
const animationsOn = (page: Page, selector: string) =>
  page.evaluate(
    (sel) =>
      [...document.querySelectorAll(sel)].flatMap((element) =>
        element.getAnimations().map((animation) => (animation as CSSAnimation).animationName ?? ''),
      ),
    selector,
  )

test.describe('with motion', () => {
  test('the header’s dropdown fades down as it opens', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 })
    await page.goto(routes.home())
    const button = page.getByRole('banner').getByRole('button', { name: 'Професионално обучение' })
    await button.click()
    const panel = `#${await button.getAttribute('aria-controls')}`
    await expect(page.locator(panel)).toBeVisible()
    expect((await animationsOn(page, panel)).join()).toContain('panel-down')
  })

  test('the mobile menu fades up as it opens', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 })
    await page.goto(routes.home())
    await page.getByRole('banner').getByRole('button', { name: 'Меню', exact: true }).click()
    await expect(page.getByRole('dialog')).toBeVisible()
    expect((await animationsOn(page, 'dialog[open]')).join()).toContain('dialog-in')
  })
})

// The signature moments ticked on 09.12.2026 (docs/motion.md § 16).
test.describe('signature moments', () => {
  test('Contact’s pins wait above their maps and drop on as the cards come into view', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1440, height: 900 })
    await page.goto(routes.contact())
    const section = page.locator('section[data-pins="drop"]')
    await expect(section).toHaveAttribute('data-reveal', 'waiting')
    await section.scrollIntoViewIfNeeded()
    await expect(section).toHaveAttribute('data-reveal', 'shown')
    await expect(section.locator('article')).toHaveCount(2)
    // Every part of the section ends fully shown.
    await expect
      .poll(() =>
        section.evaluate((element) =>
          [...element.querySelectorAll('*')].every(
            (part) => getComputedStyle(part).opacity !== '0',
          ),
        ),
      )
      .toBe(true)
  })

  test('the Translations dropzone is never left hidden', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 })
    await page.goto(routes.translations())
    const zone = page.getByRole('heading', { name: 'Пуснете документа тук' }).locator('..')
    await zone.scrollIntoViewIfNeeded()
    await expect(zone).toBeVisible()
    await expect
      .poll(() => zone.evaluate((element) => getComputedStyle(element.parentElement!).opacity))
      .toBe('1')
  })
})

// The motion pass's last step (v0.80.0; docs/motion.md § 14 and § 20).
test.describe('finishing touches', () => {
  test('the voucher island’s pointer glides onto the window once it comes into view', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1440, height: 900 })
    await page.goto(routes.vouchers())
    const window = page.locator('section', {
      has: page.getByRole('heading', { name: /Как да кандидатствате/ }),
    })
    const pointer = window.locator('svg[aria-hidden="true"]').last()
    await window.last().scrollIntoViewIfNeeded()
    await expect(window.last()).toHaveAttribute('data-reveal', 'shown')
    expect(
      await pointer.evaluate((element) =>
        element.getAnimations().map((animation) => (animation as CSSAnimation).animationName),
      ),
    ).toEqual([expect.stringContaining('pointer-arrive')])
    // It ends where it rests, fully shown.
    await expect
      .poll(() => pointer.evaluate((element) => getComputedStyle(element).opacity))
      .toBe('1')
  })

  test('a header link’s underline fades in on hover; the current page’s is there', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1440, height: 900 })
    await page.goto(routes.news())
    const nav = page.getByRole('banner')
    const colour = (name: string) =>
      nav
        .getByRole('link', { name, exact: true })
        .evaluate((element) => getComputedStyle(element).textDecorationColor)
    expect(await colour('Новини')).not.toBe('rgba(0, 0, 0, 0)')
    expect(await colour('За нас')).toBe('rgba(0, 0, 0, 0)')
    await nav.getByRole('link', { name: 'За нас', exact: true }).hover()
    await expect.poll(() => colour('За нас')).not.toBe('rgba(0, 0, 0, 0)')
  })

  test('the About island’s polaroid straightens while its button has keyboard focus', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1440, height: 900 })
    await page.goto(routes.home())
    const island = page.locator('section[aria-labelledby="about-island-title"]')
    const button = island.getByRole('link').last()
    test.skip((await button.count()) === 0, 'This database’s island has no button.')
    const tilt = () =>
      island.evaluate((element) => getComputedStyle(element.querySelector('figure')!).transform)
    const resting = await tilt()
    expect(resting).not.toBe('matrix(1, 0, 0, 1, 0, 0)')
    await button.focus()
    await page.keyboard.press('Shift+Tab')
    await page.keyboard.press('Tab')
    await expect.poll(tilt).toBe('matrix(1, 0, 0, 1, 0, 0)')
  })
})

test.describe('with reduced motion', () => {
  test.use({ reducedMotion: 'reduce' })

  test('the voucher island’s pointer simply sits on its corner', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 })
    await page.goto(routes.vouchers())
    const window = page
      .locator('section', { has: page.getByRole('heading', { name: /Как да кандидатствате/ }) })
      .last()
    await window.scrollIntoViewIfNeeded()
    expect(
      await window
        .locator('svg[aria-hidden="true"]')
        .last()
        .evaluate((element) => element.getAnimations().length),
    ).toBe(0)
  })

  test('what opens is simply there', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 })
    await page.goto(routes.home())
    await page.getByRole('banner').getByRole('button', { name: 'Меню', exact: true }).click()
    await expect(page.getByRole('dialog')).toBeVisible()
    expect(await animationsOn(page, 'dialog[open]')).toEqual([])
  })
})
