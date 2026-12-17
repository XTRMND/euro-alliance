// A group's timetable as choices, not free text (v0.91.0; the admin audit of 17.12.2026, approved
// by the user: «i agree with all findings higher than low being implemented»). It was two texts,
// «Учебни дни» and «Учебни часове», which staging filled six ways for a time («18.00 до 20.50»,
// «15:00 - 16:30 ч.») and with the class length inside the days («Събота по 3 уч.часа»). Some
// groups meet on one of two timetables («понеделник и сряда / вторник и четвъртък»), so a
// timetable is one or more rows: the days, from, to, and the class hours a day. Pure: the CMS, the
// site, the staging seed and the tests share it; the migration has its own copy of the reading.

export const weekdays = ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'] as const
export type Weekday = (typeof weekdays)[number]

export type ScheduleRow = {
  days?: Weekday[] | null
  from?: string | null
  to?: string | null
  academicHours?: number | null
}

/** «18:00»: what `<input type="time">` gives. */
export const isTime = (value: string) => /^([01]\d|2[0-3]):[0-5]\d$/.test(value)

/** True, or why a row doesn't hold together. */
export function checkRow(row: ScheduleRow): true | string {
  if (!row.days?.length) return 'Изберете поне един ден.'
  for (const time of [row.from, row.to]) if (time && !isTime(time)) return 'Часът е във вида 18:00.'
  if (row.to && !row.from) return 'Изберете и началния час.'
  if (row.from && row.to && row.to <= row.from) return 'Краят е след началото.'
  return true
}

/** The words a timetable is said in: Bulgarian in the admin, messages/*.json on the site. */
export type ScheduleWords = {
  weekday: Record<Weekday, string>
  /** «понеделник и сряда», «понеделник, сряда и петък». */
  list: (items: string[]) => string
  /** «или», between two timetables. */
  or: string
  /** «от понеделник до петък», for three days or more in a row. */
  range: (from: string, to: string) => string
  /** «по 3 учебни часа». */
  academicHours: (count: number) => string
}

/** «9:00»: the hour without its leading zero. */
const clock = (time: string) => time.replace(/^0(\d)/, '$1')

function daysText(days: Weekday[], words: ScheduleWords): string {
  const sorted = [...new Set(days)].sort((a, b) => weekdays.indexOf(a) - weekdays.indexOf(b))
  const first = weekdays.indexOf(sorted[0]!)
  const consecutive = sorted.every((day, i) => weekdays.indexOf(day) === first + i)
  if (consecutive && sorted.length >= 3)
    return words.range(words.weekday[sorted[0]!], words.weekday[sorted.at(-1)!])
  return words.list(sorted.map((day) => words.weekday[day]))
}

function timeText(row: ScheduleRow, words: ScheduleWords): string {
  const time = row.from ? (row.to ? `${clock(row.from)}–${clock(row.to)}` : clock(row.from)) : null
  const hours = row.academicHours ? words.academicHours(row.academicHours) : null
  return [time, hours].filter(Boolean).join(', ')
}

/**
 * The ticket's two lines, «Учебни дни» and «Учебни часове»: «понеделник и сряда или вторник и
 * четвъртък» and «18:00–21:00, по 3 учебни часа». Timetables with different hours can't be split:
 * all of it is the days' line.
 */
export function scheduleParts(
  rows: ScheduleRow[] | null | undefined,
  words: ScheduleWords,
): { days: string | null; hours: string | null } {
  const shown = (rows ?? []).filter((row) => row.days?.length)
  if (!shown.length) return { days: null, hours: null }
  const times = shown.map((row) => timeText(row, words))
  if (times.every((time) => time === times[0]))
    return {
      days: shown.map((row) => daysText(row.days!, words)).join(` ${words.or} `),
      hours: times[0] || null,
    }
  return {
    days: shown
      .map((row, i) => [daysText(row.days!, words), times[i]].filter(Boolean).join(', '))
      .join(` ${words.or} `),
    hours: null,
  }
}

/** «понеделник и сряда или вторник и четвъртък, 18:00–21:00»: the two lines as one. */
export function scheduleText(
  rows: ScheduleRow[] | null | undefined,
  words: ScheduleWords,
): string | null {
  const { days, hours } = scheduleParts(rows, words)
  return [days, hours].filter(Boolean).join(', ') || null
}

/** The admin's words (it's in Bulgarian only). */
export const adminScheduleWords: ScheduleWords = {
  weekday: {
    mon: 'пн',
    tue: 'вт',
    wed: 'ср',
    thu: 'чт',
    fri: 'пт',
    sat: 'сб',
    sun: 'нд',
  },
  list: (items) => new Intl.ListFormat('bg', { type: 'conjunction' }).format(items),
  or: 'или',
  range: (from, to) => `${from} до ${to}`,
  academicHours: (count) => `по ${count} уч. ч.`,
}

// --- From the old free text (the staging seed's fixtures; the migration has its copy) -----------

const dayNames: [Weekday, RegExp][] = [
  ['mon', /^(понеделник|пн)/],
  ['tue', /^(вторник|вт)/],
  ['wed', /^(сряда|ср)/],
  ['thu', /^(четвъртък|чт)/],
  ['fri', /^(петък|пт)/],
  ['sat', /^(събот|сб)/],
  ['sun', /^(недел|нд)/],
]

function readDays(text: string): Weekday[] {
  const words = text.toLowerCase().match(/[\p{L}]+/gu) ?? []
  const days: Weekday[] = []
  let range = false
  for (const word of words) {
    if (word === 'до' && days.length) {
      range = true
      continue
    }
    const day = dayNames.find(([, name]) => name.test(word))?.[0]
    if (!day) continue
    if (range) {
      const from = weekdays.indexOf(days.at(-1)!)
      days.push(...weekdays.slice(from + 1, weekdays.indexOf(day) + 1))
      range = false
    } else days.push(day)
  }
  return [...new Set(days)]
}

/** «понеделник и сряда / вторник и четвъртък» and «18.00 до 20.50» as timetable rows. */
export function readSchedule(
  days: string | null | undefined,
  hours: string | null | undefined,
): ScheduleRow[] | null {
  const both = `${days ?? ''} ${hours ?? ''}`
  const time = (hours ?? '').match(/(\d{1,2})[.:](\d{2})\s*(?:-|–|—|до)\s*(\d{1,2})[.:](\d{2})/)
  const pad = (hour: string, minute: string) => `${hour.padStart(2, '0')}:${minute}`
  const academic = Number(both.match(/по\s*(\d+)\s*уч/i)?.[1] ?? NaN)
  const rows = (days ?? '')
    .split(/\s*\/\s*|\s+или\s+/)
    .map(readDays)
    .filter((found) => found.length)
    .map((found) => ({
      days: found,
      from: time ? pad(time[1]!, time[2]!) : null,
      to: time ? pad(time[3]!, time[4]!) : null,
      academicHours: Number.isInteger(academic) ? academic : null,
    }))
  return rows.length ? rows : null
}
