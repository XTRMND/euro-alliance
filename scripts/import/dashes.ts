// No dash as punctuation on the site (the user, 17.12.2026: «get rid of em dashes sitewide»).
// The old site's texts use – and — where Bulgarian also takes a colon or a comma: the scraper
// rewrites them here, and the migration of v0.86.0 did the same to what was already imported.
// Ranges keep their en dash, closed up («2014–2020», «8:30–18:00»). Official names that carry a
// dash keep it (the user: «All but names»); so does the EU programmes' notice, which is quoted
// as supplied and isn't scraped.

/** Names written with a dash by their owners: left as they are. */
export const namesWithDash = [
  'Аграрен университет – Пловдив',
  'Търговско-промишлена камара – Пловдив',
  'Държавен фонд „Земеделие“ – Разплащателна агенция',
]

// Where the rules below read a sentence wrong, the old site's exact phrase and its rewrite.
const phrases: [string, string][] = [
  ['Цар Освободител – Александър II', 'Цар Освободител, Александър II'],
  ['Музеен център за съвременна история – Пловдив', 'Музеен център за съвременна история, Пловдив'],
  ['ИНВЕСТБАНК – ПЛОВДИВ', 'ИНВЕСТБАНК, ПЛОВДИВ'],
  ['НА ЦЕНАТА ОТ МИНАЛАТА ГОДИНА – 498', 'НА ЦЕНАТА ОТ МИНАЛАТА ГОДИНА: 498'],
  ['А СЪРЦЕТО И УМЪТ – ВАШИ СЪВЕТНИЦИ', 'А СЪРЦЕТО И УМЪТ, ВАШИ СЪВЕТНИЦИ'],
  ['програмата –Пловдив', 'програмата Пловдив'],
  ['WP5 – Мобилност', 'WP5: Мобилност'],
  ['на таксата – 13.04.2023', 'на таксата: 13.04.2023'],
  ['по график – ', 'по график: '],
  ['личността и обществото – учене', 'личността и обществото: учене'],
  ['решения в момента – от надграждане', 'решения в момента: от надграждане'],
  ['обучаемите – закуски', 'обучаемите: закуски'],
  ['GDPR - РЕГЛАМЕНТ', 'GDPR: РЕГЛАМЕНТ'],
  ['вторник и четвъртък – първата', 'вторник и четвъртък: първата'],
  ['В СЪРЦЕТО СИ – ЗА ХОРАТА', 'В СЪРЦЕТО СИ, ЗА ХОРАТА'],
]

const dash = '[–—]'
const space = '[\\s\\u00a0]'

// A comma, not a colon, before these: the dash only joined two clauses.
const joining =
  /^(защото|за да|докато|като|който|която|което|които|но|а|и|или|тъй като|когато|ако|така|тя|той|то|те|от тогава|дори)(?![\p{L}])/iu

const words = (text: string) => text.trim().replace(/^-/, '').split(/\s+/).filter(Boolean).length

/**
 * A dash used as punctuation becomes what the sentence reads as: a colon after a short label at
 * the start of a line («ТАКСА ЗА УЧАСТИЕ: 18 лева», «Първа награда: LED нощна лампа»), a comma
 * inside a sentence, nothing where it marks a list item, a colon where it ends the line.
 * `lineStart`: the text begins a paragraph, a list item or a line (false for the text after a
 * bold label in the same paragraph).
 */
export function withoutDashes(text: string, { lineStart = true } = {}): string {
  let out = text
  for (const [from, to] of phrases) out = out.replaceAll(from, to)
  if (!/[–—]/.test(out)) return out
  const kept: string[] = []
  for (const name of namesWithDash)
    out = out.replaceAll(name, () => `\u0000${kept.push(name) - 1}\u0000`)

  // A list item's marker at the start of a line.
  if (lineStart) out = out.replace(new RegExp(`^${space}*${dash}${space}*`), '')
  out = out
    // Ranges: numbers on both sides («2014 – 2020», «8:30 – 18:00»; not «Проект 1 – 3D …»).
    .replace(
      new RegExp(`(\\d)${space}*${dash}${space}*(?=\\d[\\d.:]*(?![\\p{L}\\d]))`, 'gu'),
      '$1–',
    )
    // A list item's marker: after «:» or «;» inside a line (at its start, below).
    .replace(new RegExp(`([:;])${space}+${dash}${space}+`, 'g'), '$1 ')
    // At the end, the value follows on the next line.
    .replace(new RegExp(`${space}*${dash}${space}*$`), ':')

  // The rest, one at a time from the left, each read against the text before and after it: an
  // em dash, or an en dash with a space on either side (a range's is closed up).
  const pattern = new RegExp(`${space}*—${space}*|${space}+–${space}*|–${space}+`)
  for (let match = pattern.exec(out); match; match = pattern.exec(out)) {
    const before = out.slice(0, match.index)
    const after = out.slice(match.index + match[0].length)
    const sentenceEnd = after.search(/[.!?](\s|$)/)
    const restOfSentence = sentenceEnd < 0 ? after : after.slice(0, sentenceEnd)
    // What leads up to the dash since the line or the sentence began.
    const boundary = Math.max(...[...before.matchAll(/[.!?:;]\s/g)].map((m) => m.index + 2), 0)
    const lead = before.slice(boundary)
    const continuing = boundary === 0 && !lineStart
    const parenthesis = pattern.test(restOfSentence)
    const explained = /:(\s|$)/.test(restOfSentence)
    const grade = /^\d+ клас/.test(after)
    // A name or a heading after it («партньор: CETT Barcelona»), outside a text in capitals.
    const capital = /^\p{Lu}/u.test(after) && /\p{Ll}/u.test(lead + after.slice(0, 40))
    // A value after it: a date, an amount, hours («ТАКСА ЗА УЧАСТИЕ: 18 лева»).
    const value = /^\d/.test(after) && !lead.includes(',') && !grade
    const label =
      !continuing && !lead.includes(',') && words(lead) <= 6 && !joining.test(after) && !grade
    const colon =
      before.trim() === '' ? !lineStart : !parenthesis && !explained && (label || capital || value)
    out = `${before.replace(/\s+$/, '')}${colon ? ':' : ','} ${after}`
  }
  return out.replace(/\u0000(\d+)\u0000/g, (_, i: string) => kept[Number(i)])
}

type LexicalNode = { type?: string; text?: string; children?: LexicalNode[] }

/** withoutDashes over a Lexical tree's text, each text node read with its place in its line. */
export function treeWithoutDashes<T>(root: T): T {
  const visit = (node: LexicalNode) => {
    if (!node.children) return
    let lineStart = true
    for (const child of node.children) {
      if (child.type === 'text' && typeof child.text === 'string') {
        child.text = withoutDashes(child.text, { lineStart })
        lineStart = false
      } else if (child.type === 'linebreak') lineStart = true
      else {
        visit(child)
        lineStart = false
      }
    }
  }
  visit(root as LexicalNode)
  return root
}
