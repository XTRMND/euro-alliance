import { expect, type Locator, test } from '@playwright/test'
import { routes } from '@/lib/routes'
import { expectUsable } from './usable'

// Header, mobile menu and footer (PR 5): landmarks, the skip link, the menu dialog and the logo.

test.describe('desktop', () => {
  test.use({ viewport: { width: 1440, height: 900 } })

  test('has the page landmarks, with labelled navigation', async ({ page }) => {
    await page.goto('/')

    await expect(page.getByRole('banner')).toHaveCount(1)
    await expect(page.getByRole('main')).toHaveCount(1)
    await expect(page.getByRole('contentinfo')).toHaveCount(1)
    await expect(page.getByRole('navigation', { name: 'Основна навигация' })).toBeVisible()
    await expect(page.getByRole('navigation', { name: 'Връзки в долния колонтитул' })).toBeVisible()
  })

  test('starts with a skip link to the content', async ({ page }) => {
    await page.goto('/')

    await page.keyboard.press('Tab')
    const skip = page.getByRole('link', { name: 'Към съдържанието' })
    await expect(skip).toBeFocused()
    await expect(skip).toBeVisible()

    await page.keyboard.press('Enter')
    await expect(page.getByRole('main')).toBeFocused()
  })

  test('the logo on the homepage goes back to the top and focuses the content', async ({
    page,
  }) => {
    await page.goto('/')
    await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight))

    await page.getByRole('banner').getByRole('link', { name: 'Евро Алианс, начало' }).click()

    await expect(page.getByRole('main')).toBeFocused()
    await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(0)
    expect(new URL(page.url()).pathname).toBe('/')
  })

  test('«Професионално обучение» is a disclosure with its three programmes', async ({ page }) => {
    await page.goto('/')
    const nav = page.getByRole('navigation', { name: 'Основна навигация' })
    const button = nav.getByRole('button', { name: 'Професионално обучение' })
    await expect(button).toHaveAttribute('aria-expanded', 'false')

    await button.click()
    await expect(button).toHaveAttribute('aria-expanded', 'true')
    for (const name of [
      'ЦПО професии',
      'Педагогически специалисти',
      'Земеделски производители',
      'Компютърни курсове',
    ]) {
      await expect(nav.getByRole('link', { name })).toBeVisible()
    }

    await page.keyboard.press('Escape')
    await expect(button).toHaveAttribute('aria-expanded', 'false')
    await expect(button).toBeFocused()
    await expect(nav.getByRole('link', { name: 'ЦПО професии' })).toBeHidden()
  })

  // The user, 17.12.2026: a page opened from the header started at its courses, not its hero.
  // Next turns smooth scrolling off while it changes pages only when <html> says it's on
  // (data-scroll-behavior); smooth, its scroll to the top raced through the sections (v0.85.1).
  test('a page opened from the header starts at its top', async ({ page }) => {
    await page.goto('/')
    const nav = page.getByRole('navigation', { name: 'Основна навигация' })
    for (const [name, path] of [
      ['ЦПО професии', routes.professions()],
      ['Педагогически специалисти', routes.teachers()],
    ]) {
      await nav.getByRole('button', { name: 'Професионално обучение' }).click()
      await nav.getByRole('link', { name }).click()
      await expect(page).toHaveURL(new RegExp(`${path}$`))
      await expect(page.locator('h1')).toBeVisible()
      // Once any scroll has settled.
      await page.waitForTimeout(1000)
      expect(await page.evaluate(() => window.scrollY), name).toBe(0)
    }
  })

  test('the cookie settings button asks the consent dialog to open', async ({ page }) => {
    await page.goto('/')
    const opened = page.evaluate(
      () =>
        new Promise<boolean>((resolve) =>
          window.addEventListener('ea:open-cookie-settings', () => resolve(true), { once: true }),
        ),
    )

    await page.getByRole('button', { name: 'Настройки на бисквитките' }).click()

    expect(await opened).toBe(true)
  })
})

// The header's controls never run into each other or the logo, on either side of the switches to
// the tablet header (744px) and the desktop header (1140px).
for (const width of [
  1440, 1280, 1270, 1269, 1180, 1140, 1139, 1024, 834, 820, 768, 744, 743, 390, 360,
]) {
  test(`header controls don't overlap at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 })
    await page.goto('/')

    const overlaps = await page.getByRole('banner').evaluate((header) => {
      const boxes = [...header.querySelectorAll('a, button')]
        .map((element) => ({ element, box: element.getBoundingClientRect() }))
        .filter(({ box }) => box.width > 0 && box.height > 0)
      const found: string[] = []
      for (const [i, a] of boxes.entries()) {
        for (const b of boxes.slice(i + 1)) {
          if (a.element.contains(b.element) || b.element.contains(a.element)) continue
          const x = Math.min(a.box.right, b.box.right) - Math.max(a.box.left, b.box.left)
          const y = Math.min(a.box.bottom, b.box.bottom) - Math.max(a.box.top, b.box.top)
          if (x > 0 && y > 0) found.push(`${a.element.textContent} × ${b.element.textContent}`)
        }
      }
      return found
    })

    expect(overlaps).toEqual([])
  })
}

// From 1140px the desktop header, set tighter up to 1269px for «Езикови курсове» (v0.53.1: a 14"
// MacBook, about 1147–1204px wide, had got the tablet header since v0.47.0): every link on one
// line, none hidden, and room before the logo.
for (const width of [1140, 1147, 1180, 1204, 1269, 1270, 1280, 1366, 1440]) {
  test(`the desktop header fits at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 })
    await page.goto('/')
    const banner = page.getByRole('banner')
    await expect(banner.getByRole('button', { name: 'Меню', exact: true })).toBeHidden()
    await expect(banner.getByRole('link', { name: 'Свържете се' })).toBeVisible()

    const fit = await banner.evaluate((header) => {
      const box = (selector: string) => header.querySelector(selector)!.getBoundingClientRect()
      const nav = box('nav ul')
      // The header's own logo (the menu's, in its closed dialog, has no box).
      const logoImage = [...header.querySelectorAll('img')].find(
        (image) => image.getBoundingClientRect().width > 0,
      )!
      const logo = logoImage.getBoundingClientRect()
      const controls = [...header.querySelectorAll('nav a, nav button, div > ul a, div > a')]
        .filter((element) => element.getBoundingClientRect().width > 0)
        .filter((element) => !element.contains(logoImage))
      const lines = controls.map((element) => {
        const range = document.createRange()
        range.selectNodeContents(element)
        // A new line starts below the last one (the ▾ sits lower, but on the same line).
        let lines = 0
        let bottom = -Infinity
        for (const rect of [...range.getClientRects()].sort((a, b) => a.top - b.top)) {
          if (rect.height === 0) continue
          if (rect.top >= bottom - 1) lines++
          bottom = Math.max(bottom, rect.bottom)
        }
        return lines
      })
      const end = [...header.querySelectorAll('ul')].at(-1)!.getBoundingClientRect()
      return {
        controls: controls.length,
        wrapped: controls.filter((_, i) => lines[i] > 1).map((element) => element.textContent),
        leftGap: logo.left - nav.right,
        rightGap: end.left - logo.right,
        overflow: header.scrollWidth - header.clientWidth,
      }
    })

    expect(fit.controls).toBeGreaterThanOrEqual(6)
    expect(fit.wrapped).toEqual([])
    expect(fit.leftGap).toBeGreaterThanOrEqual(24)
    expect(fit.rightGap).toBeGreaterThanOrEqual(24)
    expect(fit.overflow).toBe(0)
  })
}

// From 744px to 1139px the tablet header (589:317, Trello #24): the right side's links, the logo
// and the button on top, the logo centred between two sides of equal width; under a perforation the
// left side's links, centred, on one row. No menu button, nothing on two lines, no overflow.
for (const width of [744, 768, 820, 834, 1024, 1139]) {
  test(`the tablet header fits at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 })
    await page.goto('/')
    const banner = page.getByRole('banner')
    await expect(banner.getByRole('button', { name: 'Меню', exact: true })).toBeHidden()
    await expect(banner.getByRole('link', { name: 'Свържете се' })).toBeVisible()

    const fit = await banner.evaluate((header) => {
      const visible = (element: Element) => element.getBoundingClientRect().width > 0
      const logo = [...header.querySelectorAll('img')].find(visible)!.getBoundingClientRect()
      const nav = header.querySelector('nav ul')!
      const top = [...header.querySelectorAll('ul')].at(-1)!
      const cta = [...header.querySelectorAll('a')].find(
        (a) => a.textContent === 'Свържете се' && visible(a),
      )!
      const rows = (list: Element) =>
        new Set([...list.children].map((item) => Math.round(item.getBoundingClientRect().top))).size
      const lines = [...nav.querySelectorAll(':scope > li > *'), ...top.querySelectorAll('a')]
        .filter(visible)
        .filter((element) => element.getBoundingClientRect().height > 48)
        .map((element) => element.textContent)
      const centre = (box: DOMRect) => box.left + box.width / 2
      const navBox = nav.getBoundingClientRect()
      return {
        links: nav.querySelectorAll(':scope > li').length + top.querySelectorAll('a').length,
        navRows: rows(nav),
        tall: lines,
        logoOffCentre: Math.abs(centre(logo) - innerWidth / 2),
        navOffCentre: Math.abs(centre(navBox) - innerWidth / 2),
        navBelowLogo: navBox.top >= logo.bottom,
        topRight: top.getBoundingClientRect().right <= logo.left,
        ctaLeft: cta.getBoundingClientRect().left >= logo.right,
        overflow: header.scrollWidth - header.clientWidth,
      }
    })

    expect(fit.links).toBeGreaterThanOrEqual(5)
    expect(fit.navRows).toBe(1)
    expect(fit.tall).toEqual([])
    expect(fit.logoOffCentre).toBeLessThanOrEqual(1)
    expect(fit.navOffCentre).toBeLessThanOrEqual(1)
    expect(fit.navBelowLogo).toBe(true)
    expect(fit.topRight).toBe(true)
    expect(fit.ctaLeft).toBe(true)
    expect(fit.overflow).toBe(0)
  })
}

test.describe('on a touch screen at 834px', () => {
  test.use({ viewport: { width: 834, height: 1194 }, hasTouch: true })

  test('«Професионално обучение» opens with a tap in the tablet header', async ({ page }) => {
    await page.goto('/')
    const nav = page.getByRole('navigation', { name: 'Основна навигация' })
    const button = nav.getByRole('button', { name: 'Професионално обучение' })

    await button.tap()
    await expect(button).toHaveAttribute('aria-expanded', 'true')
    await expect(nav.getByRole('link', { name: 'ЦПО професии' })).toBeVisible()
  })
})

test.describe('on a touch screen at 1180px', () => {
  test.use({ viewport: { width: 1180, height: 820 }, hasTouch: true })

  test('«Професионално обучение» opens with a tap', async ({ page }) => {
    await page.goto('/')
    const nav = page.getByRole('navigation', { name: 'Основна навигация' })
    const button = nav.getByRole('button', { name: 'Професионално обучение' })

    await button.tap()
    await expect(button).toHaveAttribute('aria-expanded', 'true')
    await expect(nav.getByRole('link', { name: 'ЦПО професии' })).toBeVisible()
  })
})

/**
 * The navigation items a visitor sees in `scope`, in order: each link's name and address, each
 * group's button, and whether the item is one of a group's. The logo and «Свържете се» aren't in
 * a list, so they don't count.
 */
const navItems = (scope: Locator) =>
  scope
    .locator('li a, li button')
    .filter({ visible: true })
    .evaluateAll((elements) =>
      elements.map((element) => {
        const text = element.cloneNode(true) as Element
        for (const hidden of text.querySelectorAll('[aria-hidden="true"]')) hidden.remove()
        return {
          name: text.textContent?.trim(),
          href: element.getAttribute('href'),
          inGroup: Boolean(element.closest('li')?.parentElement?.closest('li')),
        }
      }),
    )

// The phone's menu is the desktop header's links, one to one (v0.83.0). Both are read from the
// page, so the test holds whatever the CMS says.
test('the phone menu has the header’s links: same names, addresses and order', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto('/')
  const banner = page.getByRole('banner')
  const headerGroup = banner.getByRole('button', { name: 'Професионално обучение' })
  await headerGroup.click()
  await expect(headerGroup).toHaveAttribute('aria-expanded', 'true')
  const header = await navItems(banner)

  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto('/')
  await page.getByRole('button', { name: 'Меню', exact: true }).click()
  const dialog = page.getByRole('dialog', { name: 'Меню' })
  const menuGroup = dialog.getByRole('button', { name: 'Професионално обучение' })
  await menuGroup.click()
  await expect(menuGroup).toHaveAttribute('aria-expanded', 'true')
  const menu = await navItems(dialog)

  // Not empty on both sides: links on each side of the logo, and the open group's own.
  expect(header.filter((item) => !item.inGroup).length).toBeGreaterThan(1)
  expect(header.filter((item) => item.inGroup).length).toBeGreaterThan(0)
  expect(menu).toEqual(header)
})

test.describe('mobile menu', () => {
  test.use({ viewport: { width: 390, height: 844 } })

  test('opens as a dialog, keeps focus inside and closes with Esc', async ({ page }) => {
    await page.goto('/')
    const button = page.getByRole('button', { name: 'Меню', exact: true })
    await expect(button).toHaveAttribute('aria-expanded', 'false')

    await button.focus()
    await page.keyboard.press('Enter')

    const dialog = page.getByRole('dialog', { name: 'Меню' })
    await expect(dialog).toBeVisible()
    await expect(button).toHaveAttribute('aria-expanded', 'true')
    await expect(dialog.getByRole('link', { name: 'Езикови курсове' })).toBeVisible()

    // The page behind is inert: Tab never reaches it. Past the last item, focus goes to the
    // browser's own controls (body here) and then back into the menu, as with any modal <dialog>.
    let leftToBrowser = false
    for (let i = 0; i < 15; i++) {
      await page.keyboard.press('Tab')
      const where = await dialog.evaluate((el) =>
        el.contains(document.activeElement) ? 'dialog' : document.activeElement?.tagName,
      )
      expect(['dialog', 'BODY']).toContain(where)
      if (where === 'BODY') leftToBrowser = true
      else if (leftToBrowser) break
    }
    expect(await dialog.evaluate((el) => el.contains(document.activeElement))).toBe(true)

    await page.keyboard.press('Escape')
    await expect(dialog).toBeHidden()
    await expect(button).toBeFocused()
    await expect(button).toHaveAttribute('aria-expanded', 'false')
  })

  test('opens «Професионално обучение» as a group; Esc closes only the group', async ({ page }) => {
    await page.goto('/')
    await page.getByRole('button', { name: 'Меню', exact: true }).click()
    const dialog = page.getByRole('dialog', { name: 'Меню' })
    const group = dialog.getByRole('button', { name: 'Професионално обучение' })

    await group.click()
    await expect(group).toHaveAttribute('aria-expanded', 'true')
    await expect(dialog.getByRole('link', { name: 'Земеделски производители' })).toBeVisible()
    await expect(dialog.getByRole('link', { name: 'Компютърни курсове' })).toBeVisible()

    await page.keyboard.press('Escape')
    await expect(group).toHaveAttribute('aria-expanded', 'false')
    await expect(dialog).toBeVisible()
    await expect(dialog.getByRole('link', { name: 'Езикови курсове' })).toHaveAttribute(
      'href',
      '/courses',
    )
  })

  // Trello #25: left open while the window grew past the breakpoint, the menu stayed modal but
  // hidden, so the header didn't answer and the page didn't scroll.
  test('closes when the window grows past the header breakpoint', async ({ page }) => {
    await page.goto('/')
    await page.getByRole('button', { name: 'Меню', exact: true }).click()
    await expect(page.getByRole('dialog', { name: 'Меню' })).toBeVisible()

    await page.setViewportSize({ width: 1440, height: 900 })

    await expect(page.locator('dialog[open]')).toHaveCount(0)
    await expectUsable(page)
  })

  test('closes with its close button', async ({ page }) => {
    await page.goto('/')
    await page.getByRole('button', { name: 'Меню', exact: true }).click()

    await page.getByRole('button', { name: 'Затвори менюто' }).click()

    await expect(page.getByRole('dialog')).toBeHidden()
  })

  test('shows the central office phone and email', async ({ page }) => {
    await page.goto('/')
    await page.getByRole('button', { name: 'Меню', exact: true }).click()

    const dialog = page.getByRole('dialog', { name: 'Меню' })
    await expect(dialog.getByRole('link', { name: '+359 886 601 108' })).toHaveAttribute(
      'href',
      'tel:+359886601108',
    )
    await expect(dialog.getByRole('link', { name: 'office@euro-alliance.net' })).toHaveAttribute(
      'href',
      'mailto:office@euro-alliance.net',
    )
  })
})

// The footer's text under the logo is the client's (v0.27.0, «Навигация» → «Долна част»); the EU
// funding notice is out of the footer and shows only if the client fills it in again.
// The header stays at the top (v0.82.0): what a link leads to, and every Tab stop, clear of it.
test.describe('the sticky header', () => {
  // Without smooth scrolling, so each position is measured where the browser leaves it.
  test.use({ reducedMotion: 'reduce' })

  for (const width of [1440, 834, 390]) {
    test(`stays on screen and covers no target or Tab stop at ${width}px`, async ({ page }) => {
      await page.setViewportSize({ width, height: 800 })
      await page.goto('/about-us#istoria', { waitUntil: 'networkidle' })
      const header = page.getByRole('banner')
      const bottom = () => header.evaluate((el) => el.getBoundingClientRect().bottom)

      await expect.poll(() => header.evaluate((el) => el.getBoundingClientRect().top)).toBe(0)
      expect(await page.evaluate(() => window.scrollY)).toBeGreaterThan(0)
      const target = await page.locator('#istoria').evaluate((el) => el.getBoundingClientRect().top)
      expect(target).toBeGreaterThanOrEqual(await bottom())

      // Backwards from the footer, as the browser scrolls each stop into view itself.
      await page.getByRole('contentinfo').getByRole('link').last().focus()
      const covered: string[] = []
      for (let stop = 0; stop < 40; stop++) {
        await page.keyboard.press('Shift+Tab')
        const focused = await page.evaluate(() => {
          const el = document.activeElement as HTMLElement | null
          // The skip link shows over the header on purpose (the footer is short enough since
          // v0.92.0 for these stops to reach it at 390px).
          if (!el || el === document.body || el.closest('header')) return null
          if (el.matches('a[href="#main"]')) return null
          const box = el.getBoundingClientRect()
          if (box.width === 0 || box.height === 0) return null
          return {
            top: box.top,
            label: (el.innerText || el.getAttribute('aria-label') || '').slice(0, 40),
          }
        })
        if (focused && focused.top < (await bottom()) - 1) covered.push(focused.label)
      }
      expect(covered).toEqual([])
    })
  }
})

test('the footer has the licence line under the logo and no funding notice', async ({ page }) => {
  await page.goto('/')
  const footer = page.getByRole('contentinfo')
  await expect(
    footer.getByText(
      'Лицензиран център за професионално обучение, лиценз № 200312088 от 15.11.2003',
    ),
  ).toBeVisible()
  await expect(footer.getByText(/Проект №/)).toHaveCount(0)
  await expect(footer.locator('img[src*="logo-strip"]')).toHaveCount(0)
})

// The footer is a site map since v0.92.0 (the user, 17.12.2026: «a lot of these redirect to the
// same page / parts of it»): every link a page of its own, none twice, Facebook under the logo.
test('the footer is a site map: one link per page, none twice', async ({ page }) => {
  await page.goto('/')
  const footer = page.getByRole('contentinfo')
  const nav = footer.getByRole('navigation')
  await expect(nav.getByRole('heading', { level: 2 })).toHaveText([
    'Езикови курсове',
    'Професионално обучение',
    'Преводи',
    'Евро Алианс',
  ])
  const hrefs = await nav
    .getByRole('link')
    .evaluateAll((links) => links.map((link) => link.getAttribute('href') ?? ''))
  expect(hrefs.length).toBeGreaterThanOrEqual(12)
  expect(new Set(hrefs).size).toBe(hrefs.length)
  // A page, not a spot on one.
  expect(hrefs.filter((href) => href.includes('#'))).toEqual([])
  expect(hrefs).toEqual(
    expect.arrayContaining([
      routes.courses(),
      routes.courses({ tab: 'exams' }),
      routes.teachers(),
      routes.computerCourses(),
      routes.news(),
      routes.contact(),
    ]),
  )
  await expect(footer.getByRole('link', { name: 'Facebook' })).toHaveAttribute(
    'href',
    'https://www.facebook.com/EvroAlians',
  )
  await expect(footer.getByRole('link', { name: 'Политика за бисквитките' })).toHaveAttribute(
    'href',
    routes.cookies(),
  )
})

// Next preloads the 404's stylesheet on every page; a preload no page applies is a console
// warning (v0.94.3). The 404's styles ride with the layout's.
test('a page preloads no stylesheet it doesn’t apply', async ({ page }) => {
  const warnings: string[] = []
  page.on('console', (message) => {
    if (/preloaded using link preload but not used/.test(message.text()))
      warnings.push(message.text())
  })
  for (const path of [routes.home(), routes.courses()]) {
    await page.goto(path, { waitUntil: 'load' })
    const unused = await page.evaluate(() => {
      const applied = new Set(
        [...document.querySelectorAll<HTMLLinkElement>('link[rel="stylesheet"]')].map(
          (l) => l.href,
        ),
      )
      return [...document.querySelectorAll<HTMLLinkElement>('link[rel="preload"][as="style"]')]
        .map((l) => l.href)
        .filter((href) => !applied.has(href))
    })
    expect(unused, path).toEqual([])
  }
  await page.waitForTimeout(3500)
  expect(warnings).toEqual([])
})
