import { expect, test } from '@playwright/test'
import { aboutSections, routes } from '@/lib/routes'

// The About page (PR 16), from the seeded `about` global.

// Reduced motion: anchors jump instead of scrolling smoothly, which under a busy CPU can outlast
// the assertion's timeout (the tests are about where the links lead, not the motion).
test.use({ viewport: { width: 1440, height: 900 }, reducedMotion: 'reduce' })

test('the subnav links the sections and marks the one in view', async ({ page }) => {
  await page.goto(routes.about())
  const subnav = page.getByRole('navigation', { name: 'Раздели на страницата' })

  await expect(subnav.getByRole('link')).toHaveText([
    'История',
    'Стандарти',
    'Документи',
    'Проекти',
  ])
  await expect(subnav.getByRole('link', { name: 'История' })).toHaveAttribute(
    'aria-current',
    'true',
  )
  await subnav.getByRole('link', { name: 'Проекти' }).click()
  await expect(page.locator(`#${aboutSections.projects}`)).toBeInViewport()
  await expect(subnav.getByRole('link', { name: 'Проекти' })).toHaveAttribute(
    'aria-current',
    'true',
  )
})

// Trello #35: «Екип» and e-learning are off the page; their old addresses land on About itself.
test('has no «Екип» or e-learning section, and their old addresses land on About', async ({
  page,
}) => {
  await page.goto(routes.about())
  await expect(page.locator('#ekip, #elektronno-obuchenie')).toHaveCount(0)
  await expect(page.getByRole('heading', { name: 'Учете откъдето ви е удобно' })).toHaveCount(0)

  for (const old of ['/About-us/Our-Team', '/About-us/Online-Education']) {
    const response = await page.request.get(old, { maxRedirects: 0 })
    expect(response.status(), old).toBe(301)
    const location = new URL(response.headers().location, 'http://localhost')
    expect(location.pathname + location.hash, old).toBe(routes.about())
  }
})

test('the footer’s About links reach their sections', async ({ page }) => {
  for (const section of ['history', 'documents', 'projects'] as const) {
    await page.goto(routes.about(section))
    await expect(page.locator(`#${aboutSections[section]}`)).toBeInViewport()
  }
})

// Trello #45: History is a journey along a dotted line, every milestone on the page.
const milestones = [
  { year: '1999', titles: ['Начало в Пловдив'] },
  { year: '2003', titles: ['Лиценз от НАПОО', 'ISO 9001'] },
  { year: '2017', titles: ['ISO 9001:2015'] },
  { year: '2025', titles: ['Европейски проект'] },
]

test('History lists every milestone in order, each with its sticker', async ({ page }) => {
  await page.goto(routes.about('history'))
  const history = page.locator(`#${aboutSections.history}`)
  const stops = history.locator('ol > li')

  await expect(stops).toHaveCount(milestones.length)
  for (const [i, { year, titles }] of milestones.entries()) {
    const stop = stops.nth(i)
    await expect(stop.locator('p').first()).toHaveText(year)
    await expect(stop.getByRole('heading', { level: 3 })).toHaveText(titles)
    // The sticker is decoration: an image without a name.
    await expect(stop.locator('img[src*="history-"]')).toHaveAttribute('alt', '')
  }
  // The year tabs are gone: nothing to operate, and the line and the plane say nothing.
  await expect(history.getByRole('tablist')).toHaveCount(0)
  await expect(history.getByRole('button')).toHaveCount(0)
  await expect(history.locator('svg:not([aria-hidden] svg)')).toHaveCount(0)
  // With reduced motion (this file's setting) nothing waits to be revealed.
  await expect(history.locator('[data-in]')).toHaveCount(0)
  await expect(page.locator('[data-reveal]')).toHaveCount(0)
})

test.describe('with motion', () => {
  test.use({ reducedMotion: 'no-preference' })

  test('the journey appears once, as it comes into view', async ({ page }) => {
    await page.goto(routes.about())
    const stops = page.locator(`#${aboutSections.history} ol > li`)
    await expect(stops).toHaveCount(milestones.length)
    // Below the first screen every stop waits, hidden.
    for (const stop of await stops.all()) await expect(stop).toHaveAttribute('data-in', 'waiting')
    await expect(stops.first().locator('p').first()).toHaveCSS('opacity', '0')

    await stops.first().scrollIntoViewIfNeeded()
    await page.mouse.wheel(0, 300)
    for (const stop of await stops.all()) await expect(stop).toHaveAttribute('data-in', 'shown')
    await expect(stops.last().locator('p').first()).toHaveCSS('opacity', '1')

    // Once: scrolling away and back changes nothing.
    await page.mouse.wheel(0, -2000)
    await page.mouse.wheel(0, 2000)
    for (const stop of await stops.all()) await expect(stop).toHaveAttribute('data-in', 'shown')
  })
})

test.describe('with motion', () => {
  test.use({ reducedMotion: 'no-preference' })

  // The pinboard's tiles drop on once, as it comes into view (docs/motion.md § 15).
  test('the «в цифри» tiles wait below the screen and drop onto the board', async ({ page }) => {
    await page.goto(routes.about())
    const board = page.locator('section[aria-labelledby="about-figures"] ul')
    const frame = board.locator('..')
    await expect(frame).toHaveAttribute('data-reveal', 'waiting')
    await expect(board.locator('> li').first()).toHaveCSS('opacity', '0')
    await board.scrollIntoViewIfNeeded()
    await expect(frame).toHaveAttribute('data-reveal', 'shown')
    await expect(board.locator('> li').last()).toHaveCSS('opacity', '1')
  })

  // Trello #46, step 2: the sections below the first screen fade up once.
  test('the sections below fade up as they come into view', async ({ page }) => {
    await page.goto(routes.about())
    const standards = page.locator(`#${aboutSections.standards}`)
    await expect(standards).toHaveAttribute('data-reveal', 'waiting')
    const part = standards.locator('> :not([hidden])').first()
    await expect(part).toHaveCSS('opacity', '0')
    await standards.scrollIntoViewIfNeeded()
    await expect(standards).toHaveAttribute('data-reveal', 'shown')
    await expect(part).toHaveCSS('opacity', '1')
    // The navy band before the footer too.
    const band = page.locator('[data-reveal]').last()
    await band.scrollIntoViewIfNeeded()
    await expect(band).toHaveAttribute('data-reveal', 'shown')
  })
})

// Trello #42 (v3): «в цифри» is a pinboard, the first figure its large navy tile.
test('«в цифри» pins every figure to the board, and nothing leaves its object', async ({
  page,
}) => {
  await page.goto(routes.about())
  const section = page.locator('section[aria-labelledby="about-figures"]')
  await expect(section.getByRole('heading', { level: 2 })).toHaveText('ЕВРО-АЛИАНС в цифри')
  const tiles = section.locator('ul > li')
  const count = await tiles.count()
  expect(count).toBeGreaterThanOrEqual(3)

  for (const width of [1440, 1024, 768, 390, 360]) {
    await page.setViewportSize({ width, height: 900 })
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth - innerWidth),
      `${width}px`,
    ).toBe(0)
    // Every value and caption is inside its tile.
    const outside = await tiles.evaluateAll((items) =>
      items.flatMap((item) => {
        const box = item.getBoundingClientRect()
        return [...item.querySelectorAll('p')]
          .filter((text) => {
            const range = document.createRange()
            range.selectNodeContents(text)
            const rect = range.getBoundingClientRect()
            return rect.left < box.left - 6 || rect.right > box.right + 6
          })
          .map((text) => text.textContent)
      }),
    )
    expect(outside, `${width}px`).toEqual([])
  }
  // The first figure is the hero: the widest and tallest tile on the wide board.
  await page.setViewportSize({ width: 1440, height: 900 })
  const boxes = await tiles.evaluateAll((items) =>
    items.map((item) => item.getBoundingClientRect().height),
  )
  expect(boxes[0]).toBe(Math.max(...boxes))
})

test.describe('without scripts', () => {
  test.use({ javaScriptEnabled: false })

  test('History shows every milestone', async ({ page }) => {
    await page.goto(routes.about('history'))
    const history = page.locator(`#${aboutSections.history}`)
    for (const { titles } of milestones)
      for (const title of titles)
        await expect(history.getByRole('heading', { name: title, exact: true })).toBeVisible()
    await expect(history.locator('img[src*="history-"]').first()).toBeVisible()
  })
})

test('«Стандарти» is the bento grid, without the old ticket', async ({ page }) => {
  await page.goto(routes.about('standards'))
  const standards = page.locator(`#${aboutSections.standards}`)

  await expect(standards.getByRole('article')).toHaveCount(7)
  await expect(standards.getByRole('heading', { level: 3 })).toHaveText([
    'Групи и преподаватели',
    'Езикови системи',
    'Учебни центрове',
    'Програми и учебници',
    'Лицензиран ЦПО',
    'Индивидуален подход',
    'Отстъпки и вноски',
  ])
  await expect(standards).toContainText('6–12')
  await expect(standards).not.toContainText('ЦПО към НАПОО')
})

test('a licence opens full size and closes again', async ({ page }) => {
  await page.goto(routes.about('licences'))
  await expect(page.locator(`#${aboutSections.licences}`)).toBeInViewport()

  await page.getByRole('button', { name: 'Виж в цял размер: Лиценз за ЦПО от НАПОО' }).click()
  const dialog = page.getByRole('dialog', { name: 'Лиценз за ЦПО от НАПОО' })
  await expect(dialog).toBeVisible()
  await expect(dialog.getByRole('img')).toHaveAttribute('alt', /200312088/)
  await dialog.getByRole('button', { name: 'Затвори' }).click()
  await expect(dialog).toBeHidden()
})

test('the scans load at their card size, not full width', async ({ page }) => {
  await page.goto(routes.about('licences'))
  const scans = page.locator(`#${aboutSections.licences} button img`)

  await expect(scans.first()).toBeVisible()
  for (const scan of await scans.all()) {
    await expect(scan).toHaveJSProperty('complete', true)
    // A 220px card on a 1× screen takes the 256px file (sizes="220px").
    const width = await scan.evaluate((img: HTMLImageElement) =>
      Number(new URL(img.currentSrc).searchParams.get('w')),
    )
    expect(width).toBeLessThanOrEqual(256)
  }
})

test('both funded projects show with their EU logos', async ({ page }) => {
  await page.goto(routes.about('projects'))
  const projects = page.locator(`#${aboutSections.projects}`).getByRole('article')

  await expect(projects).toHaveCount(2)
  await expect(projects.nth(1)).toContainText('BG16RFPR001-1.004-1004')
  for (const project of await projects.all()) {
    await expect(project.getByRole('img')).toBeVisible()
  }
})
