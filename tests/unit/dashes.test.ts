import { readdirSync, readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import * as about from '@/seed/about'
import * as data from '@/seed/data'
import * as legal from '@/seed/legal'
import * as professions from '@/seed/professions'
import * as programs from '@/seed/programs'
import { namesWithDash, treeWithoutDashes, withoutDashes } from '../../scripts/import/dashes'

// No dash as punctuation on the site (the user, 17.12.2026; v0.86.0). Ranges keep a closed-up en
// dash; official names and the EU programmes' notice keep theirs.

describe('withoutDashes', () => {
  it('gives a short label at the start of a line a colon', () => {
    expect(withoutDashes('ТАКСА ЗА УЧАСТИЕ – 18 лева')).toBe('ТАКСА ЗА УЧАСТИЕ: 18 лева')
    expect(withoutDashes('Първа награда – LED нощна лампа')).toBe('Първа награда: LED нощна лампа')
    expect(withoutDashes('Работен пакет 4 – Преподаване и учене')).toBe(
      'Работен пакет 4: Преподаване и учене',
    )
  })

  it('gives a dash inside a sentence a comma', () => {
    expect(withoutDashes('Технологията не е дестинацията — тя е лостът:')).toBe(
      'Технологията не е дестинацията, тя е лостът:',
    )
    expect(withoutDashes('с модерни методи – защото всеки напредва')).toBe(
      'с модерни методи, защото всеки напредва',
    )
    expect(
      withoutDashes(
        'бе представена от г-н Николай Коев – финансов мениджър, и г-жа Нина Колева – координатор на проекта.',
      ),
    ).toBe(
      'бе представена от г-н Николай Коев, финансов мениджър, и г-жа Нина Колева, координатор на проекта.',
    )
  })

  it('makes a pair of dashes a pair of commas', () => {
    expect(
      withoutDashes('За много региони – особено крайбрежните райони – туризмът е нещо повече.'),
    ).toBe('За много региони, особено крайбрежните райони, туризмът е нещо повече.')
  })

  it('gives a name or a value after it a colon', () => {
    expect(withoutDashes('ще бъде нашият уважаван партньор – CETT Barcelona (училище)')).toBe(
      'ще бъде нашият уважаван партньор: CETT Barcelona (училище)',
    )
    expect(
      withoutDashes('Начало на занятията по учебната програма за съответното ниво – 1 октомври.'),
    ).toBe('Начало на занятията по учебната програма за съответното ниво: 1 октомври.')
  })

  it('names a pupil’s grade with a comma', () => {
    expect(withoutDashes('Естел – 2 клас')).toBe('Естел, 2 клас')
  })

  it('drops a list item’s marker, and ends a line that leads to a value with a colon', () => {
    expect(withoutDashes('– ножици, макетни ножове и други')).toBe('ножици, макетни ножове и други')
    expect(withoutDashes('оборудвани с: – адаптирани пътеки; – достъпни тоалетни')).toBe(
      'оборудвани с: адаптирани пътеки; достъпни тоалетни',
    )
    expect(withoutDashes('Срок за плащане на таксата –')).toBe('Срок за плащане на таксата:')
  })

  it('closes up a range, and leaves «Проект 1 – 3D» alone as one', () => {
    expect(withoutDashes('селските райони 2014 – 2020, съфинансирана')).toBe(
      'селските райони 2014–2020, съфинансирана',
    )
    expect(withoutDashes('работно време 8:30 – 18:00')).toBe('работно време 8:30–18:00')
    expect(withoutDashes('Проект 1 – 3D Табло с флагове')).toBe('Проект 1: 3D Табло с флагове')
  })

  it('keeps official names', () => {
    for (const name of namesWithDash) expect(withoutDashes(`от ${name}, с`)).toBe(`от ${name}, с`)
  })

  it('reads the text after a bold label as the label’s value', () => {
    expect(withoutDashes(' — след държавен изпит', { lineStart: false })).toBe(
      ': след държавен изпит',
    )
  })

  it('rewrites a Lexical tree, each text with its place in its line', () => {
    const text = (value: string, format = 0) => ({ type: 'text', text: value, format })
    const tree = {
      type: 'root',
      children: [
        { type: 'paragraph', children: [text('Свидетелство', 1), text(' — след държавен изпит.')] },
        { type: 'listitem', children: [text('– адаптирани пътеки')] },
      ],
    }
    expect(
      treeWithoutDashes(tree).children.map((block) => block.children.map((t) => t.text)),
    ).toEqual([['Свидетелство', ': след държавен изпит.'], ['адаптирани пътеки']])
  })
})

// What the site shows from our own files: the UI strings, the base seed and the scraper's fixtures.
const punctuation = /—|[\s ]–|–[\s ]/
const allowed = (text: string) =>
  namesWithDash.reduce((rest, name) => rest.replaceAll(name, ''), text)

function strings(value: unknown, key = '', out: string[] = []): string[] {
  if (typeof value === 'string') {
    // The EU programmes' notice is quoted as supplied; the import report isn't on the site.
    if (key !== 'disclaimer') out.push(value)
  } else if (Array.isArray(value)) for (const item of value) strings(item, key, out)
  else if (value && typeof value === 'object')
    for (const [k, v] of Object.entries(value)) strings(v, k, out)
  return out
}

describe('our copy', () => {
  it.each([
    ['src/messages/bg.json', JSON.parse(readFileSync('src/messages/bg.json', 'utf8'))],
    ['src/messages/en.json', JSON.parse(readFileSync('src/messages/en.json', 'utf8'))],
    ['src/seed (base seed)', [about, data, legal, professions, programs]],
    ...readdirSync('seed')
      .filter((file) => file.endsWith('.json') && file !== 'notes.json')
      .map((file) => [`seed/${file}`, JSON.parse(readFileSync(`seed/${file}`, 'utf8'))]),
  ])('%s has no dash used as punctuation', (_, source) => {
    expect(strings(source).filter((text) => punctuation.test(allowed(text)))).toEqual([])
  })
})

// A hyphen with a space on each side stands for a dash too («НВО - подготовка», v0.94.2). The
// fixtures keep the old site's (its news titles) until the office edits them.
describe('our own copy', () => {
  it.each([
    ['src/messages/bg.json', JSON.parse(readFileSync('src/messages/bg.json', 'utf8'))],
    ['src/messages/en.json', JSON.parse(readFileSync('src/messages/en.json', 'utf8'))],
    ['src/seed (base seed)', [about, data, legal, professions, programs]],
  ])('%s has no spaced hyphen', (_, source) => {
    expect(strings(source).filter((text) => /\S - \S/.test(text))).toEqual([])
  })
})
