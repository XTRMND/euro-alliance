// What a course's text fields refuse (the user, 17.12.2026: «brainstorm anything as input it
// SHOULD reject and length»), after a card showed «ВЪЗРАСТНИ ВЪЗРАСТНИ, …» in its tags. On top of
// each field's length and characters (src/lib/text-rules.ts). The level, the entry level and the
// card's second tag are choices since (src/lib/course-levels.ts). Pure: the CMS's validators,
// `pnpm text-limits:report` and the tests share it.

export type CourseFields = {
  title?: string | null
  highlight?: string | null
  audience?: string | null
  language?: string | null
}

type Rule = (value: string, course: CourseFields) => true | string

/** The audience as the card says it, by the stem of its word (src/lib/courses.ts, courseTags). */
const audienceStems: Record<string, RegExp> = {
  adults: /(?<!\p{L})възраст/iu,
  students: /(?<!\p{L})учени[кц]/iu,
  companies: /(?<!\p{L})фирм/iu,
}
const foreigners = /(?<!\p{L})чужден/iu

function audienceWord(course: CourseFields): RegExp | undefined {
  if (course.language === 'bulgarian' && course.audience === 'adults') return foreigners
  return course.audience ? audienceStems[course.audience] : undefined
}

// --- Any text on the card ---------------------------------------------------------------

/** Two words of four letters or more in capitals, and most letters capitals: an old site's title. */
export function isShouting(value: string): boolean {
  const letters = [...value].filter((char) => /\p{L}/u.test(char))
  const upper = letters.filter((char) => char === char.toUpperCase() && char !== char.toLowerCase())
  const loudWords = value.match(/(?<!\p{L})\p{Lu}{4,}(?!\p{L})/gu) ?? []
  return letters.length >= 8 && upper.length / letters.length >= 0.7 && loudWords.length >= 2
}

/** An em dash, or an en dash beside a space: punctuation (v0.86.0), not a range. */
export const punctuationDash = (value: string) => /—|\s–|–\s/.test(value)

/** Spaces at the ends and doubled inside go, silently. */
export const tidy = (value: string) => value.replace(/[  ]{2,}/g, ' ').trim()

const plain: Rule = (value) => {
  if (isShouting(value))
    return 'Без главни букви за целия текст: само в началото и в съкращенията (ДЗИ, НАПОО). Картата слага главни сама, където ги има.'
  if (punctuationDash(value))
    return 'Тире само между числа или нива, без интервали: «2026–2027», «A1–B1». Иначе запетая или двоеточие.'
  return true
}

/** A full stop after a word, not after an abbreviation («кл.», «вкл.»). */
const endsWithStop = (value: string) => /\p{L}{4,}\.$/u.test(value)

const line: Rule = (value, course) => {
  const checked = plain(value, course)
  if (checked !== true) return checked
  if (endsWithStop(value)) return 'Без точка накрая: това е етикет, не изречение.'
  return true
}

// --- The tags above the title -----------------------------------------------------------------

const notTheAudience =
  (what: string): Rule =>
  (value, course) => {
    const checked = line(value, course)
    if (checked !== true) return checked
    if (/^[\p{P}\s]/u.test(value)) return 'Започнете с дума, не с препинателен знак.'
    const word = audienceWord(course)
    if (word?.test(value))
      return `${what} вече започва с аудиторията (полето «Аудитория»): тук само уточнение, например «11–12 клас».`
    return true
  }

// --- The title and its highlight -------------------------------------------------------------

const checkHighlight: Rule = (value, course) => {
  const checked = line(value, course)
  if (checked !== true) return checked
  if (course.title && !course.title.includes(value))
    return 'Фразата трябва да е част от заглавието, буква по буква, за да се подчертае.'
  return true
}

/** By the field's name in `courses`. */
export const courseRules: Record<string, Rule> = {
  title: line,
  highlight: checkHighlight,
  description: plain,
  audienceNote: notTheAudience('Картата'),
  levelName: plain,
  duration: plain,
}

/** The tidying each field gets before it's checked. */
export const courseTidy: Record<string, (value: string) => string> = {}
