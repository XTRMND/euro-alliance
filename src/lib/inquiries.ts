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

export const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/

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
export function rateLimiter(limit = 5, windowMs = 10 * 60 * 1000) {
  const hits = new Map<string, number[]>()
  return (key: string, now = Date.now()): boolean => {
    // Addresses that have gone quiet are forgotten, so the list can't grow without end.
    if (hits.size > 10_000) {
      for (const [other, times] of hits) {
        if (times.every((time) => now - time >= windowMs)) hits.delete(other)
      }
    }
    const recent = (hits.get(key) ?? []).filter((time) => now - time < windowMs)
    if (recent.length >= limit) {
      hits.set(key, recent)
      return false
    }
    recent.push(now)
    hits.set(key, recent)
    return true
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

/** «2026-11-21» is a real day, today or later (in Sofia). */
export function validNeededBy(value: string, now = new Date()): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false
  const date = new Date(`${value}T12:00:00.000Z`)
  if (Number.isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== value) return false
  return value >= sofiaDay(now)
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
