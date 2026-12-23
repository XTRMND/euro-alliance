import AxeBuilder from '@axe-core/playwright'
import { expect, test } from '@playwright/test'
import { staticRedirects } from '@/lib/redirects'
import { routes } from '@/lib/routes'

// The 404 page and the old site's addresses (PR 19, docs/content-import.md § 5).

// Reduced motion: axe checks the copy after its fade-in, not halfway through it.
test.use({ reducedMotion: 'reduce' })

test('an unknown address is a real 404, with search and places to start', async ({ page }) => {
  const response = await page.goto('/nyama-takava-stranitsa')
  expect(response?.status()).toBe(404)
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Тази страница я няма')
  await expect(page.getByRole('searchbox', { name: 'Търсене в сайта' })).toBeVisible()
  await expect(
    page
      .getByRole('navigation', { name: 'Основни раздели' })
      .getByRole('link', { name: 'Курсове' }),
  ).toHaveAttribute('href', routes.courses())

  await page.getByRole('searchbox', { name: 'Търсене в сайта' }).fill('бисквитки')
  await page.getByRole('button', { name: 'Търси' }).click()
  await expect(page).toHaveURL(/\/search\?q=/)
})

// Next builds the 404 page in the browser from an empty shell, where the layout's inline scripts
// don't run: HeadScripts runs them (src/components/shell/HeadScripts.tsx).
test('the 404 page runs the consent defaults and loads the handwriting', async ({ page }) => {
  await page.goto('/nyama-takava-stranitsa')
  await expect(page.locator('html')).toHaveAttribute('data-hand-font', '')
  const defaults = await page.evaluate(() =>
    (window as unknown as { dataLayer?: unknown[][] }).dataLayer
      ?.map((entry) => Array.from(entry))
      .filter((entry) => entry[0] === 'consent' && entry[1] === 'default'),
  )
  expect(defaults).toHaveLength(1)
  expect(defaults?.[0][2]).toMatchObject({ analytics_storage: 'denied', ad_storage: 'denied' })
})

for (const width of [1440, 390]) {
  test(`the 404 page has no axe violations at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 })
    await page.goto('/nyama-takava-stranitsa')
    const results = await new AxeBuilder({ page }).analyze()
    expect(results.violations.map((v) => v.id)).toEqual([])
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(
      width,
    )
  })
}

test('every old address redirects once, with a 301, whatever its case', async ({ request }) => {
  for (const [from, to] of Object.entries(staticRedirects)) {
    // As the old site wrote it (capitalized) and with a trailing slash.
    const old = from.replace(/(^|[/-])([a-z])/g, (_, sep, c: string) => sep + c.toUpperCase())
    for (const path of [old, `${from}/`]) {
      const response = await request.get(path, { maxRedirects: 0 })
      expect(response.status(), path).toBe(301)
      const location = new URL(response.headers().location, 'http://localhost')
      expect(location.pathname + location.search + location.hash, path).toBe(to)
    }
    // One hop: the target isn't a redirect. Language pages other than English have no content
    // yet, so they're 404s until the client adds them (docs/decisions.md).
    const target = await request.get(to.split('#')[0], { maxRedirects: 0 })
    const pending = to.startsWith('/language-education/') && !to.includes('/english-language')
    expect(pending ? [200, 404] : [200], to).toContain(target.status())
  }
})

test('an old address the map doesn’t know is a 404, not the homepage', async ({ request }) => {
  const response = await request.get('/About-us/Something-Else', { maxRedirects: 0 })
  expect(response.status()).toBe(404)
})

test('a new address with a trailing slash loses it', async ({ request }) => {
  const response = await request.get('/courses/', { maxRedirects: 0 })
  expect(response.status()).toBe(308)
  expect(response.headers().location).toMatch(/\/courses$/)
})

test('the old English copies redirect for now, with a 302', async ({ request }) => {
  for (const [old, to] of [
    ['/en/Vouchers', '/vouchers'],
    ['/en/en/News?page=2', '/news'],
    ['/en', '/'],
  ]) {
    const response = await request.get(old, { maxRedirects: 0 })
    expect(response.status(), old).toBe(302)
    expect(new URL(response.headers().location, 'http://localhost').pathname, old).toBe(to)
  }
})

test('the old news listing’s pages go to the corresponding larger page', async ({ request }) => {
  const response = await request.get('/News?page=12', { maxRedirects: 0 })
  expect(response.status()).toBe(301)
  const location = new URL(response.headers().location, 'http://localhost')
  expect(location.pathname + location.search).toBe('/news?page=6')
  const last = await request.get('/News?page=68', { maxRedirects: 0 })
  expect(last.headers().location).toMatch(/\/news\?page=34$/)
  const current = await request.get('/news/?page=12', { maxRedirects: 0 })
  expect(current.headers().location).toMatch(/\/news\?page=12$/)
})

// Trello #30: the section pages live at the old site's addresses, lowercased.
test('an old address that is a page now lands on it in one hop, with its query', async ({
  request,
}) => {
  for (const [old, to] of [
    ['/Vouchers', '/vouchers'],
    ['/Professional-Education/Training-for-farmers', routes.farmersProfession()],
    [routes.farmersProfession().toUpperCase(), routes.farmersProfession()],
    ['/Contact-Us', '/contact-us'],
    ['/Courses?kategoria=ezitsi', '/courses?kategoria=ezitsi'],
    [
      '/Language-Education/Language-Education-For-Students/English-Language',
      '/language-education/language-education-for-students/english-language',
    ],
    ['/About-us/Personal-data-GDPR', '/about-us/personal-data-gdpr'],
    // The old spelling, in any case, goes straight to the fixed one.
    [
      '/language-education/language-educations-for-adults/english-language',
      '/language-education/language-education-for-adults/english-language',
    ],
  ]) {
    const response = await request.get(old, { maxRedirects: 0 })
    expect(response.status(), old).toBe(301)
    const location = new URL(response.headers().location, 'http://localhost')
    expect(location.pathname + location.search, old).toBe(to)
    expect((await request.get(to, { maxRedirects: 0 })).status(), to).toBe(200)
  }
})

test('staging’s transliterated addresses go to their pages, until launch', async ({ request }) => {
  for (const [old, to] of [
    ['/kursove', '/courses'],
    [
      '/kursove?kategoria=ezitsi&auditoria=vazrastni',
      '/courses?kategoria=ezitsi&auditoria=vazrastni',
    ],
    ['/kursove/test-course-a', '/courses/test-course-a'],
    ['/novini?stranitsa=2', '/news?page=2'],
    [
      '/ezitsi/angliyski/vazrastni',
      '/language-education/language-education-for-adults/english-language',
    ],
    ['/za-nas', '/about-us'],
    ['/poveritelnost', '/about-us/personal-data-gdpr'],
    ['/kontakti?tema=prevodi', '/contact-us?tema=prevodi'],
  ]) {
    const response = await request.get(old, { maxRedirects: 0 })
    expect(response.status(), old).toBe(301)
    const location = new URL(response.headers().location, 'http://localhost')
    expect(location.pathname + location.search, old).toBe(to)
  }
})

// A deleted or mistyped upload's address is a 404, not a server error (the admin check of
// 11.12.2026): Payload reads a public collection's disk without looking the record up.
test('a missing image or file is a 404', async ({ request }) => {
  for (const address of [
    '/api/media/file/test-no-such-image.png',
    '/api/files/file/test-no-such-file.pdf',
  ]) {
    expect((await request.get(address)).status(), address).toBe(404)
  }
})
