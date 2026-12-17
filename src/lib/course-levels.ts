// A course's level, entry level and card tag as choices, not free text (the user, 17.12.2026:
// «this should be selectable… so should the level be»), after a card showed «ЗА ВСИЧКИ НИВА ОТ
// А1 ДО С1 вкл.» in its bubble and «ВАЛИДИРАНЕ» as its tag. Pure: the CMS, the staging seed and
// the tests share it; the migration (20261217_160000_course_choices) has its own copy of the reading.

/** The CEFR levels. */
export const cefrLevels = ['A1', 'A2', 'B1', 'B2', 'C1', 'C2'] as const
/** «Английски език за ученици» (P2–C1): its textbook series' own levels, below B2. */
export const seriesLevels = ['P2', 'P3', 'P4', 'S1', 'S2', 'S3'] as const
/** Grades, and DigComp's numbered levels («1–2», «3–4»). */
export const numberLevels = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '10', '11', '12'] as const

export const courseLevels = [...seriesLevels, ...cefrLevels, ...numberLevels] as const
export type CourseLevel = (typeof courseLevels)[number]

const isNumber = (level: string) => /^\d+$/.test(level)

/** «A1–B1», «B2», «11–12»: what the bubble says. */
export function levelText(from?: string | null, to?: string | null): string | null {
  if (!from) return null
  return to && to !== from ? `${from}–${to}` : from
}

/** True, or why «до» doesn't go with «от» and the unit. */
export function checkLevelRange(
  from: string | null | undefined,
  to: string | null | undefined,
  unit: string | null | undefined,
): true | string {
  if (to && !from) return 'Изберете и «от».'
  if (unit === 'grade' && [from, to].some((level) => level && !isNumber(level)))
    return 'Под «Клас»: клас от 1 до 12.'
  if (!from || !to || from === to) return true
  if (isNumber(from) !== isNumber(to)) return 'И двете нива са числа, или и двете са с букви.'
  const order = isNumber(from)
    ? Number(to) - Number(from)
    : courseLevels.indexOf(to as CourseLevel) - courseLevels.indexOf(from as CourseLevel)
  return order > 0 ? true : '«До» е по-високо от «от».'
}

/** «Входно ниво»: a CEFR level, or a placement test decides. */
export const entryLevels = [...cefrLevels, 'placementTest'] as const
export type EntryLevel = (typeof entryLevels)[number]

/** «Втори етикет на картата»: empty, the card says «С ваучер» or the format. */
export const cardTags = ['groupAndIndividual', 'validation', 'teacherProgrammes'] as const
export type CardTag = (typeof cardTags)[number]

// --- From the old free text (the staging seed's fixtures; the migration has its copy) -----------

/** Cyrillic capitals typed for Latin ones: «А1», «С1». */
const latin = (text: string) =>
  text
    .toUpperCase()
    .replace(/[АВСРЕ]/g, (char) => ({ А: 'A', В: 'B', С: 'C', Р: 'P', Е: 'E' })[char]!)

/** The levels named in a text, the first and the last: «ЗА ВСИЧКИ НИВА ОТ А1 ДО С1 вкл.» → A1, C1. */
export function readLevel(
  text: string | null | undefined,
): { from: CourseLevel; to?: CourseLevel } | null {
  if (!text) return null
  const tokens = (
    latin(text).match(/(?<![A-Z0-9])(?:[ABC][12]|[PS]\d|\d{1,2})(?![A-Z0-9])/g) ?? []
  ).filter((token) => (courseLevels as readonly string[]).includes(token)) as CourseLevel[]
  if (!tokens.length) return null
  const from = tokens[0]!
  const to = tokens.at(-1)!
  return to === from ? { from } : { from, to }
}

export function readEntryLevel(text: string | null | undefined): EntryLevel | null {
  if (!text) return null
  if (/тест/i.test(text)) return 'placementTest'
  const level = latin(text.trim())
  return (cefrLevels as readonly string[]).includes(level) ? (level as EntryLevel) : null
}

export function readCardTag(text: string | null | undefined): CardTag | null {
  if (!text) return null
  const plain = text.trim().toLowerCase()
  if (plain === 'групово и индивидуално') return 'groupAndIndividual'
  if (plain === 'валидиране') return 'validation'
  if (/програми.*кредит/.test(plain)) return 'teacherProgrammes'
  return null
}

/**
 * A fixture's old text fields as the stored choices (as `storedCategory` does for categories):
 * only the fields the fixture has, so a course's choice in the admin stays when it has none.
 */
export function storedLevels(data: { level?: unknown; entryLevel?: unknown; cardTag?: unknown }): {
  level?: undefined
  levelFrom?: CourseLevel | null
  levelTo?: CourseLevel | null
  entryLevel?: EntryLevel | null
  cardTag?: CardTag | null
} {
  const text = (value: unknown) => (typeof value === 'string' ? value : null)
  const stored: ReturnType<typeof storedLevels> = {}
  if ('level' in data) {
    const level = readLevel(text(data.level))
    Object.assign(stored, {
      level: undefined,
      levelFrom: level?.from ?? null,
      levelTo: level?.to ?? null,
    })
  }
  if ('entryLevel' in data) stored.entryLevel = readEntryLevel(text(data.entryLevel))
  if ('cardTag' in data) stored.cardTag = readCardTag(text(data.cardTag))
  return stored
}
