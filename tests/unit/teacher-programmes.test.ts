import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { checkText, textKinds } from '@/lib/text-rules'
import { routes } from '@/lib/routes'
import { singlePrograms, teacherProgrammes } from '@/seed/programs'

// «Педагогически специалисти» in the old site's words (Trello #52): the 29 programmes are the
// scraper's fixture (seed/teacher-programmes.json, euro-alliance.net's list with its codes), in
// the official order, changed only in their dashes.

const fixture = JSON.parse(
  readFileSync(new URL('../../seed/teacher-programmes.json', import.meta.url), 'utf8'),
) as { code: string; number: string; title: string }[]

const dashes = (title: string) => title.replace(/ - /g, ' – ')

describe("the teachers' programmes of the seed", () => {
  it('are the old site’s 29, in the official order 01–29', () => {
    expect(fixture).toHaveLength(29)
    expect(fixture.map((programme) => programme.code)).toEqual(
      Array.from({ length: 29 }, (_, i) => String(38010001 + i)),
    )
    expect(teacherProgrammes.map((programme) => programme.number)).toEqual(
      Array.from({ length: 29 }, (_, i) => String(i + 1).padStart(2, '0')),
    )
  })

  it('have the old site’s codes, 38010001–38010029 (Trello #68)', () => {
    expect(teacherProgrammes.map((programme) => [programme.number, programme.code])).toEqual(
      fixture.map((programme) => [programme.number, programme.code]),
    )
  })

  it('each open the wizard on «Друго», by code', () => {
    expect(routes.inquireProgramme('38010001')).toBe('/contact-us?tema=drugo&programa=38010001')
  })

  it('have the old site’s full titles, only the dashes changed', () => {
    expect(teacherProgrammes.map((programme) => [programme.number, programme.title])).toEqual(
      fixture.map((programme) => [programme.number, dashes(programme.title)]),
    )
    // One title differs from the fixture at all: the dash of 28.
    expect(
      teacherProgrammes.filter((programme, i) => programme.title !== fixture[i]!.title),
    ).toEqual([
      {
        number: '28',
        code: '38010028',
        title:
          'GDPR – РЕГЛАМЕНТ (ЕС) 2016/679. Необходими мерки в учебните заведения по изискванията за защита на личните данни.',
      },
    ])
  })

  it('have no theme, and fit the field’s limit', () => {
    for (const programme of teacherProgrammes) {
      expect(Object.keys(programme)).toEqual(['number', 'code', 'title'])
      expect(checkText(programme.title, textKinds.line)).toBe(true)
    }
  })
})

describe("the teachers' page of the seed", () => {
  const page = singlePrograms.find((program) => program.type === 'teachers')!

  it('is the notebook, the plain band and the list, without figures or features', () => {
    expect(page.sections.map((section) => section.blockType)).toEqual([
      'richText',
      'steps',
      'teacherProgrammes',
    ])
  })

  it('keeps the globe on the hero and puts the books on the notebook', () => {
    expect(page.hero.sticker).toBe('teaching')
    const notebook = page.sections[0]!
    expect('sticker' in notebook && notebook.sticker).toBe('teachers')
  })

  it('writes no line for a slot the old site has no text for', () => {
    const [, band, list] = page.sections
    expect(band).not.toHaveProperty('lead')
    expect(band).not.toHaveProperty('note')
    expect(list).not.toHaveProperty('lead')
    expect(JSON.stringify(page)).not.toMatch(/Формати на обучение|Как протичат обученията/)
  })
})
