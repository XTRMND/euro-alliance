import { expect, test } from '@playwright/test'
import { devRoutes, routes } from '@/lib/routes'

// The course page (PR 10). The seeded database has no courses, so the states of board 126:1940
// are checked on the dev gallery, which renders the page's parts with fake courses.

const state = (page: import('@playwright/test').Page, name: string) =>
  page.getByRole('region', { name, exact: true })

test.describe('course states (dev gallery)', () => {
  test('an adults’ course with a free level test has its link under the stub (Trello #81)', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1440, height: 900 })
    await page.goto(devRoutes.course)
    const section = state(page, 'Тест за входно ниво')

    await expect(section.getByText('Не сте сигурни за нивото си?')).toBeVisible()
    const link = section.getByRole('link', {
      name: 'Безплатен тест за входно ниво (отваря се в нов прозорец)',
    })
    await expect(link).toHaveAttribute('href', 'https://forms.gle/dev-test-form')
    await expect(link).toHaveAttribute('target', '_blank')
    await expect(link).toHaveAttribute('rel', 'noopener noreferrer')

    // From 1024px the stub is the ticket's right 330px: the link starts where it does, 28px under.
    const ticket = await section.locator(':scope > div > div').first().boundingBox()
    const row = await section
      .getByText('Не сте сигурни за нивото си?')
      .locator('xpath=../..')
      .boundingBox()
    expect(Math.abs(row!.x - (ticket!.x + ticket!.width - 330))).toBeLessThan(2)
    expect(Math.abs(row!.y - (ticket!.y + ticket!.height + 28))).toBeLessThan(2)
  })

  test('a promotion shows the regular price struck through', async ({ page }) => {
    await page.goto(devRoutes.course)
    const ticket = state(page, 'Промоция')

    await expect(ticket.locator('s')).toHaveText('120 €')
    await expect(ticket).toContainText('Свободни места: 5')
  })

  test('a voucher course explains the voucher', async ({ page }) => {
    await page.goto(devRoutes.course)
    const ticket = state(page, 'С ваучер')

    await expect(ticket).toContainText('стойност на ваучера')
    await expect(ticket).toContainText(
      'Може да се плати изцяло с ваучер от Агенцията по заетостта.',
    )
  })

  test('few seats are highlighted, a full course closes enrolment', async ({ page }) => {
    await page.goto(devRoutes.course)

    await expect(state(page, 'Малко места')).toContainText('Остават само 2 места')
    const closed = state(page, 'Няма места')
    await expect(closed).toContainText('записването приключи')
    await expect(closed).toContainText('Няма свободни места')
    // The «Уведоми ме» form is in the stub itself (Trello #55), not a button to a wizard.
    await expect(closed.getByLabel('Имейл', { exact: true })).toBeVisible()
    await expect(closed.getByRole('button', { name: 'Уведоми ме' })).toBeVisible()
    await expect(closed.getByRole('link', { name: 'Уведоми ме за следващия курс' })).toHaveCount(0)
  })

  test('a running group: «В ход от …» and an inquiry; no group: «Попитайте»', async ({ page }) => {
    await page.goto(devRoutes.course)
    const running = state(page, 'В ход')
    await expect(running).toContainText('В ход от 1 декември 2098')
    await expect(running.getByRole('link', { name: 'Запитване' })).toBeVisible()

    const undated = state(page, 'Няма насрочена дата')
    await expect(undated).toContainText('Няма насрочена дата')
    await expect(undated).toContainText('Попитайте')
    await expect(undated.getByRole('link', { name: 'Запитване' })).toBeVisible()
  })

  test('a free course: «Безплатно» instead of a price, and «Запитване»', async ({ page }) => {
    await page.goto(devRoutes.course)
    const free = state(page, 'Безплатно')
    await expect(free.getByText('Безплатно', { exact: true }).first()).toBeVisible()
    await expect(free.getByText('Попитайте', { exact: true })).toHaveCount(0)
    await expect(free.getByRole('link', { name: 'Запитване' }).first()).toBeVisible()
  })

  test('empty fields are left out', async ({ page }) => {
    await page.goto(devRoutes.course)
    const ticket = state(page, 'Липсващи полета')

    await expect(ticket.getByText('Учебни дни')).toHaveCount(0)
    await expect(ticket.getByText('Участници')).toHaveCount(0)
    await expect(ticket.getByText('Цена', { exact: true })).toHaveCount(0)
    await expect(ticket.getByRole('heading', { name: 'Къде и за кого' })).toBeVisible()
  })
})

// A profession's course (Trello #27, 577:5834 / 579:5406), on its dev page with a fake course.
test.describe('a profession’s course (dev page)', () => {
  test('the hero goes through the profession and counts the hours', async ({ page }) => {
    await page.goto(devRoutes.courseProfession)
    const crumbs = page.getByRole('navigation', { name: 'Навигационен път' })
    await expect(crumbs.getByRole('link', { name: 'Тестова професия' })).toBeVisible()
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(
      'Тестов курс по тестова професия',
    )
    await expect(page.getByText('100ЧАСА')).toBeVisible()
    await expect(page.getByRole('link', { name: 'Кой може да участва' })).toBeVisible()
  })

  test('the breadcrumb’s short label shows on a phone only', async ({ page }) => {
    await page.goto(devRoutes.courseProfession)
    const current = page.locator('[aria-current="page"]')
    await expect(current.getByText('Курс 100 ч.')).toBeHidden()
    await page.setViewportSize({ width: 390, height: 844 })
    await expect(current.getByText('Курс 100 ч.')).toBeVisible()
    // Screen readers still get the course's title.
    expect(await current.evaluate((node) => node.textContent)).toContain(
      'Тестов курс по тестова професия',
    )
  })

  test('the ticket has the hours, the document, the profession and the project’s note', async ({
    page,
  }) => {
    await page.goto(devRoutes.courseProfession)
    const ticket = state(page, 'Билет')
    await expect(ticket).toContainText('100 учебни часа за 10 дни')
    await expect(ticket).toContainText('60 / 40 учебни часа')
    await expect(ticket).toContainText('обявява се тук; запишете се, за да ви уведомим')
    await expect(ticket).toContainText('Тестов документ, II СПК (образец 0-00 на МОН)')
    await expect(ticket.getByRole('link', { name: '3 условия за участие' })).toBeVisible()
    await expect(ticket.getByRole('link', { name: 'Тестова професия (000000)' })).toBeVisible()
    await expect(ticket.getByText('по проект', { exact: true })).toBeVisible()
    await expect(ticket).toContainText('Тестова бележка за финансирането')
    await expect(ticket.getByText('Няма насрочена дата')).toHaveCount(0)
  })

  test('the subjects are a table with a total and a theory/practice bar by the hours', async ({
    page,
  }) => {
    await page.goto(devRoutes.courseProfession)
    const section = state(page, 'Предмети с часове')
    const table = section.getByRole('table')
    await expect(table.getByRole('columnheader')).toHaveText(['№', 'Предмет', 'Часове'])
    await expect(table.getByRole('row').nth(1).getByRole('cell')).toHaveText([
      '01',
      'Тестов предмет А',
      '50',
    ])
    await expect(section).toContainText('Общо100 учебни часа')
    const [theory, practice] = await Promise.all(
      ['Теория 60 ч.', 'Практика 40 ч.'].map(async (label) => {
        const box = await section.getByText(label).boundingBox()
        return box!.width
      }),
    )
    expect(theory / practice).toBeGreaterThan(1.4)
    expect(theory / practice).toBeLessThan(1.6)
  })

  test('subjects without hours leave the cell empty, and no hours column on a phone', async ({
    page,
  }) => {
    await page.goto(devRoutes.courseProfession)
    const table = state(page, 'Предмети без часове').getByRole('table')
    const hours = table.getByRole('row').nth(1).getByRole('cell').nth(2)
    // No dash on the site (v0.86.0): the cell is empty to the eye, named for screen readers.
    await expect(hours).toHaveText('няма въведени часове')
    await expect(hours).toBeVisible()
    await page.setViewportSize({ width: 390, height: 844 })
    await expect(hours).toBeHidden()
    // With hours the column stays.
    await expect(
      state(page, 'Предмети с часове').getByRole('row').nth(1).getByRole('cell').nth(2),
    ).toBeVisible()
  })

  test('«Още по професията» is one link, to the profession', async ({ page }) => {
    await page.goto(devRoutes.courseProfession)
    const card = page.getByRole('region', { name: 'Още по професията' }).getByRole('article')
    await expect(card.getByRole('link')).toHaveCount(1)
    await expect(card.getByRole('link', { name: 'Тестова професия' })).toHaveAttribute(
      'href',
      routes.professions(),
    )
    await expect(card).toContainText(
      'Също по професията: «Друг тестов курс», 50 ч., удостоверение.',
    )
  })
})

test('an unknown course is a 404', async ({ page }) => {
  const response = await page.goto(routes.course('nyama-takav-kurs'))
  expect(response?.status()).toBe(404)
})

// The card's button stays on the price row with its label on one line (the user, 02.11.2026),
// inside the card, down to the narrowest: three in a row at 1024px, one at 320px.
for (const width of [1440, 1280, 1024, 768, 390, 320, 290]) {
  test(`the course card keeps its button on the price row at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 })
    await page.goto(devRoutes.cards)

    const rows = await page.locator('article').evaluateAll((cards) =>
      cards.flatMap((card) => {
        const button = card.querySelector<HTMLElement>('[class*="enrol"]')
        const price = button?.parentElement?.firstElementChild as HTMLElement | null
        if (!button || !price || price === button) return []
        const b = button.getBoundingClientRect()
        const p = price.getBoundingClientRect()
        const c = card.getBoundingClientRect()
        const lineHeight = parseFloat(getComputedStyle(button).lineHeight)
        const paddings = parseFloat(getComputedStyle(button).paddingTop) * 2
        return [
          {
            label: button.textContent,
            sameRow: b.top < p.bottom && b.bottom > p.top && b.left >= p.right,
            oneLine: b.height <= lineHeight + paddings + 1,
            // Inside the card with the same inset on both sides: the button never runs to the
            // card's edge (the user, 07.12.2026).
            inside: p.left >= c.left && c.right - b.right >= p.left - c.left - 1,
          },
        ]
      }),
    )

    expect(rows.length).toBeGreaterThan(0)
    expect(rows.filter((row) => !row.sameRow || !row.oneLine || !row.inside)).toEqual([])
  })
}

// Every sticker stays inside its course card (the user, 02.11.2026): it may break out of the image
// panel, but never past the card's top or sides, at rest or in the hover pose. A probe the size of
// the photo (its share of the square box, from Sticker) takes the sticker's transform, so its box is
// the photo's.
for (const width of [1440, 320]) {
  test(`every sticker stays inside its course card at ${width}px`, async ({ page }) => {
    test.setTimeout(90_000)
    await page.setViewportSize({ width, height: 900 })
    await page.goto(devRoutes.cards)
    // The final poses only: no transitions, so no waiting for them.
    await page.addStyleTag({ content: '*, *::before, *::after { transition: none !important; }' })
    const cards = page
      .getByRole('region', { name: 'Course card, every sticker' })
      .locator('article')
    const count = await cards.count()
    expect(count).toBeGreaterThan(40)

    const outside: string[] = []
    for (let i = 0; i < count; i++) {
      const card = cards.nth(i)
      await card.scrollIntoViewIfNeeded()
      for (const state of ['rest', 'hover'] as const) {
        if (state === 'hover') await card.hover()
        else await page.mouse.move(0, 0)
        const edges = await card.evaluate((article) => {
          const span = article.querySelector<HTMLElement>('[style*="--sticker-w"]')!
          const w = Number(span.style.getPropertyValue('--sticker-w'))
          const h = Number(span.style.getPropertyValue('--sticker-h'))
          let probe = span.querySelector<HTMLElement>('[data-probe]')
          if (!probe) {
            probe = document.createElement('i')
            probe.dataset.probe = ''
            Object.assign(probe.style, {
              position: 'absolute',
              left: `${(1 - w) * 50}%`,
              top: `${(1 - h) * 50}%`,
              width: `${w * 100}%`,
              height: `${h * 100}%`,
            })
            span.append(probe)
          }
          const photo = probe.getBoundingClientRect()
          const box = article.getBoundingClientRect()
          return {
            title: article.querySelector('h2')?.textContent,
            top: photo.top - box.top,
            left: photo.left - box.left,
            right: box.right - photo.right,
          }
        })
        if (Math.min(edges.top, edges.left, edges.right) < 0)
          outside.push(`${edges.title} (${state}): ${JSON.stringify(edges)}`)
      }
    }
    expect(outside).toEqual([])
  })
}
