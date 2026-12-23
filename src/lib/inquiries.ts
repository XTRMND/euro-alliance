import { topicValues } from './routes'

// Inquiries from the contact wizard (docs/cms-schema.md § 3, § 5). Topics are keyed as in the
// links that open the wizard (/contact-us?tema=prevodi), so a link preselects its topic.

export const inquiryTopics = [
  'course',
  'voucher',
  'translation',
  'levelTest',
  'corporate',
  'other',
] as const
export type InquiryTopic = (typeof inquiryTopics)[number]

/** The `tema` value of each topic in the URL (the options of Step 1, 100:260). */
export const topicSegments: Record<InquiryTopic, string> = {
  course: topicValues.course,
  voucher: topicValues.voucher,
  translation: topicValues.translation,
  levelTest: 'test-za-nivo',
  corporate: 'firmeno-obuchenie',
  other: topicValues.other,
}

export function topicFromQuery(value: string | string[] | undefined): InquiryTopic | undefined {
  const text = Array.isArray(value) ? value[0] : value
  return inquiryTopics.find((topic) => topicSegments[topic] === text)
}

export const inquiryOffices = ['plovdiv', 'sofia'] as const
export type InquiryOffice = (typeof inquiryOffices)[number]

export type RoutingRule = { topic: InquiryTopic; office?: InquiryOffice | null; email: string }

/**
 * The routing table the `inquiryRouting` global is seeded with (docs/cms-schema.md § 5): every
 * topic to office@ except translations, which go to the chosen office. Vouchers, corporate
 * training, level tests and «Друго» going to office@ is a proposed default for the client.
 */
export const defaultRouting: RoutingRule[] = [
  { topic: 'course', email: 'office@euro-alliance.net' },
  { topic: 'voucher', email: 'office@euro-alliance.net' },
  { topic: 'translation', office: 'plovdiv', email: 'prevod@euro-alliance.net' },
  { topic: 'translation', office: 'sofia', email: 'trans@euro-alliance.net' },
  { topic: 'levelTest', email: 'office@euro-alliance.net' },
  { topic: 'corporate', email: 'office@euro-alliance.net' },
  { topic: 'other', email: 'office@euro-alliance.net' },
]

export const fallbackInbox = 'office@euro-alliance.net'

/**
 * The inbox for an inquiry: the rule for its topic and office, else the topic's rule without an
 * office, else the topic's first rule, else the fallback (office@).
 */
export function routeInquiry(
  inquiry: { topic?: InquiryTopic | null; office?: InquiryOffice | null },
  table: RoutingRule[],
  fallback = fallbackInbox,
): string {
  if (!inquiry.topic) return fallback
  const rules = table.filter((rule) => rule.topic === inquiry.topic)
  const exact = rules.find((rule) => (rule.office ?? null) === (inquiry.office ?? null))
  return (exact ?? rules.find((rule) => !rule.office) ?? rules[0])?.email ?? fallback
}

/** Upload limits for translation documents (proposed in docs/cms-schema.md; confirm). */
export const uploadLimits = {
  maxFiles: 10,
  maxBytes: 20 * 1024 * 1024,
  /**
   * All the files of one inquiry together. Cloudflare (Free and Pro) refuses a request body above
   * 100 MB, so one request stays under it with the form beside the files (v0.103.0): up to four
   * files of 20 MB, or more smaller ones.
   */
  maxTotalBytes: 95_000_000,
  types: {
    'application/pdf': 'pdf',
    'image/jpeg': 'jpg',
    'image/png': 'png',
    'application/msword': 'doc',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document': 'docx',
    'application/vnd.oasis.opendocument.text': 'odt',
  } as Record<string, string>,
}

/** The file's real type from its first bytes, not its name: PDF, JPEG, PNG, DOC or ZIP-based. */
export function sniffType(bytes: Uint8Array): string | undefined {
  const starts = (...signature: number[]) => signature.every((byte, i) => bytes[i] === byte)
  if (starts(0x25, 0x50, 0x44, 0x46)) return 'application/pdf'
  if (starts(0xff, 0xd8, 0xff)) return 'image/jpeg'
  if (starts(0x89, 0x50, 0x4e, 0x47)) return 'image/png'
  if (starts(0xd0, 0xcf, 0x11, 0xe0)) return 'application/msword'
  // DOCX and ODT are ZIP archives; the declared type tells them apart.
  if (starts(0x50, 0x4b, 0x03, 0x04)) return 'application/zip'
  return undefined
}

/** Whether a file of `declared` type with these first bytes is accepted. */
export function acceptedFile(declared: string, bytes: Uint8Array): boolean {
  if (!(declared in uploadLimits.types)) return false
  const real = sniffType(bytes)
  if (real === 'application/zip') {
    return declared.includes('openxmlformats') || declared.includes('opendocument')
  }
  return real === declared
}

/** A phone number: digits with optional +, spaces, dashes, dots and brackets; 6–15 digits. */
export function validPhone(value: string): boolean {
  if (!/^\+?[\d\s\-().]+$/.test(value)) return false
  const digits = value.replace(/\D/g, '').length
  return digits >= 6 && digits <= 15
}

/** Spam signals: the hidden field filled in, or sent faster than a person could. */
export function looksLikeSpam(honeypot: string, startedAt: number, now = Date.now()): boolean {
  return honeypot.trim() !== '' || !Number.isFinite(startedAt) || now - startedAt < 3000
}

/** At most `limit` submissions per key in `windowMs` (per server instance). */
export function rateLimiter(limit = 5, windowMs = 10 * 60 * 1000, maxKeys = 10_000) {
  // Two generations of keys (M6): those seen since the last turn, and those of the turn before.
  // A key seen again moves to the new one; once the new one holds `maxKeys`, the old one is
  // forgotten whole, so a key quiet for two turns goes and the busy ones stay, and the last
  // `maxKeys` keys (at most twice that) are always held. Each call is a lookup or two, whatever
  // the count: until v0.97.5 every call past 10 000 keys went through all of them, and taking the
  // oldest key out of one Map (delete, then `keys().next()`) slowed V8 to seconds a call under a
  // flood of new keys.
  const generation = Math.max(1, maxKeys)
  let current = new Map<string, number[]>()
  let previous = new Map<string, number[]>()
  return (key: string, now = Date.now()): boolean => {
    const recent = (current.get(key) ?? previous.get(key) ?? []).filter(
      (time) => now - time < windowMs,
    )
    const allowed = recent.length < limit
    if (allowed) recent.push(now)
    if (!current.has(key)) {
      previous.delete(key)
      if (current.size >= generation) {
        previous = current
        current = new Map()
      }
    }
    current.set(key, recent)
    return allowed
  }
}

/**
 * An inquiry's status (docs/admin-redesign.md, decision 9): «Нова / В работа / Приключено».
 * Whether it led to a contract is a checkbox of its own (`contract`), which keeps it past the
 * year's retention; until v0.10.0 «Договор» was a fourth status.
 */
export const inquiryStatuses = ['new', 'in-progress', 'closed'] as const
export type InquiryStatus = (typeof inquiryStatuses)[number]

export const inquiryStatusLabels: Record<InquiryStatus, string> = {
  new: 'Нова',
  'in-progress': 'В работа',
  closed: 'Приключено',
}

export const inquiryTopicLabels: Record<InquiryTopic, string> = {
  course: 'Курс',
  voucher: 'Обучение с ваучер',
  translation: 'Превод',
  levelTest: 'Тест за ниво',
  corporate: 'Фирмено обучение',
  other: 'Друго',
}

/** A calendar day in Sofia, «2026-11-21»: the day a translation is needed by is a day there. */
export function sofiaDay(value: Date | string = new Date()): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Sofia' }).format(new Date(value))
}

/** The last day a translation can be needed by: the same day a year on (28.02 for 29.02). */
export function lastNeededBy(now = new Date()): string {
  const [year, month, day] = sofiaDay(now).split('-').map(Number) as [number, number, number]
  const next = new Date(Date.UTC(year + 1, month - 1, day, 12))
  // 29 February a year on rolls over to 1 March: the day before it.
  if (next.getUTCMonth() !== month - 1) next.setUTCDate(0)
  return next.toISOString().slice(0, 10)
}

/** «2026-11-21» is a real day, from today to a year on (in Sofia). */
export function validNeededBy(value: string, now = new Date()): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false
  const date = new Date(`${value}T12:00:00.000Z`)
  if (Number.isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== value) return false
  return value >= sofiaDay(now) && value <= lastNeededBy(now)
}

// «До кога ви трябва?» is typed as «дд.мм.гггг», and takes a digit only while some day it allows
// can still follow (the user, 17.12.2026, in place of the browser's date picker): a day past the
// month's last, a 13th month, a year before this one or after the next, a day before today or
// more than a year on can't be typed at all.

/** Every day the field takes, as its digits: «31122026» for 31.12.2026. */
export function neededByDays(now = new Date()): string[] {
  const days: string[] = []
  const last = lastNeededBy(now)
  for (
    const day = new Date(`${sofiaDay(now)}T12:00:00.000Z`);
    ;
    day.setUTCDate(day.getUTCDate() + 1)
  ) {
    const iso = day.toISOString().slice(0, 10)
    if (iso > last) return days
    days.push(`${iso.slice(8, 10)}${iso.slice(5, 7)}${iso.slice(0, 4)}`)
  }
}

/** Digits as the field shows them: «31.12.2026»; a dot appears once a digit follows it. */
export const shownDay = (digits: string) =>
  digits.replace(/^(\d{2})(\d)/, '$1.$2').replace(/^(\d{2}\.\d{2})(\d)/, '$1.$2')

/** A day typed in full, «31.12.2026» → «2026-12-31»; part of one → null. */
export function typedDay(text: string): string | null {
  const match = /^(\d{2})\.(\d{2})\.(\d{4})$/.exec(text.trim())
  return match ? `${match[3]}-${match[2]}-${match[1]}` : null
}

/** A day as stored on the inquiry: noon UTC, the same day in Sofia all year. */
export const neededByDate = (day: string) => `${day}T12:00:00.000Z`

type Dated = { neededBy?: string | null; status?: string | null }

/** Only an open inquiry is urgent: a closed one keeps its date but no longer its place. */
const dueDay = (inquiry: Dated) =>
  inquiry.neededBy && inquiry.status !== 'closed' ? sofiaDay(inquiry.neededBy) : null

export type Urgency = { state: 'overdue' | 'today' | 'tomorrow' | 'later'; label: string }

/** «просрочено · 18.11», «днес», «утре», «до 21.11»: how soon an open inquiry is needed. */
export function urgencyOf(inquiry: Dated, now = new Date()): Urgency | null {
  const day = dueDay(inquiry)
  if (!day) return null
  const today = sofiaDay(now)
  const [year, month, date] = day.split('-')
  const short = `${date}.${month}` + (year === today.slice(0, 4) ? '' : `.${year}`)
  if (day < today) return { state: 'overdue', label: `просрочено · ${short}` }
  if (day === today) return { state: 'today', label: 'днес' }
  const tomorrow = new Date(`${today}T12:00:00.000Z`)
  tomorrow.setUTCDate(tomorrow.getUTCDate() + 1)
  if (day === tomorrow.toISOString().slice(0, 10)) return { state: 'tomorrow', label: 'утре' }
  return { state: 'later', label: `до ${short}` }
}

/**
 * By urgency: open inquiries with a day they're needed by first, the overdue and the nearest at
 * the top, then the rest by the day they came, newest first.
 */
export function byUrgency<T extends Dated & { createdAt: string }>(inquiries: T[]): T[] {
  return [...inquiries].sort((a, b) => {
    const [dayA, dayB] = [dueDay(a), dueDay(b)]
    if (dayA && dayB && dayA !== dayB) return dayA < dayB ? -1 : 1
    if (Boolean(dayA) !== Boolean(dayB)) return dayA ? -1 : 1
    return a.createdAt < b.createdAt ? 1 : a.createdAt > b.createdAt ? -1 : 0
  })
}
