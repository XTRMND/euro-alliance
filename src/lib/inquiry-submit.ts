import { randomUUID } from 'node:crypto'
import { type Payload, ValidationError } from 'payload'
import sharp from 'sharp'
import {
  acceptedFile,
  type InquiryOffice,
  type InquiryTopic,
  inquiryOffices,
  inquiryTopics,
  looksLikeSpam,
  neededByDate,
  type RoutingRule,
  routeInquiry,
  uploadLimits,
  validNeededBy,
  validPhone,
} from './inquiries'
import { cleanVisitorText, textKinds } from './text-rules'
import { inspectFile, storedExtension } from './upload-checks'
import { plainEmail } from './email-address'

// Stores an inquiry from the contact wizard (docs/cms-schema.md § 3, § 5): checks it, stores the
// files and the inquiry, and queues its two emails. The server action calls it; integration tests
// call it directly. Nothing the visitor sends is trusted: every value is checked here again.

export type InquiryInput = {
  topic?: string
  office?: string
  course?: string
  /** A licensed profession's slug, from its «Запитване →» (the wizard's «Курс»). */
  profession?: string
  /** The day a translation is needed by, «2026-11-21». Optional. */
  neededBy?: string
  name?: string
  email?: string
  phone?: string
  message?: string
  answers?: { question: string; answer: string }[]
  privacyAck?: boolean
  sourcePage?: string
  /** The hidden field: people leave it empty. */
  website?: string
  /** When the wizard was opened (ms since epoch). */
  startedAt?: number
}

export type InquiryFileInput = { name: string; type: string; data: Buffer }

const field = (value: unknown, max: number) =>
  typeof value === 'string' ? value.slice(0, max) : undefined

/**
 * What the wizard sends, as the shapes it sends (security audit M4, 17.12.2026): anything else
 * is dropped before a check or a write sees it, so a stray value can't fail halfway, after the
 * files are stored. Strings are cut to a generous length here; the checks cut them to their own.
 */
export function parseInquiryInput(raw: unknown): InquiryInput {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return {}
  const value = raw as Record<string, unknown>
  const answers = Array.isArray(value.answers)
    ? value.answers.slice(0, 10).flatMap((answer: unknown) => {
        const row = answer as Record<string, unknown> | null
        return row && typeof row.question === 'string' && typeof row.answer === 'string'
          ? [{ question: row.question.slice(0, 300), answer: row.answer.slice(0, 1000) }]
          : []
      })
    : undefined
  return {
    topic: field(value.topic, 40),
    office: field(value.office, 40),
    course: field(value.course, 200),
    profession: field(value.profession, 200),
    neededBy: field(value.neededBy, 20),
    name: field(value.name, 300),
    email: field(value.email, 300),
    phone: field(value.phone, 60),
    message: field(value.message, 10_000),
    answers,
    privacyAck: value.privacyAck === true,
    sourcePage: field(value.sourcePage, 500),
    website: field(value.website, 500),
    startedAt:
      typeof value.startedAt === 'number' && Number.isFinite(value.startedAt)
        ? value.startedAt
        : undefined,
  }
}

export type FieldError =
  | 'required'
  | 'email'
  | 'phone'
  | 'privacy'
  | 'date'
  | 'fileType'
  | 'fileUnsafe'
  | 'fileActivePdf'
  | 'fileSize'
  | 'fileCount'
  | 'fileTotal'

export type SubmitResult =
  { ok: true; id: number | null } | { ok: false; errors: Partial<Record<string, FieldError>> }

const text = (value: string | undefined, max: number) => value?.trim().slice(0, max) ?? ''

// What the visitor typed, without the characters no field stores (zero-width, bidi controls,
// control characters) and cut to the inquiry fields' lengths (src/lib/text-rules.ts, Trello #29).
const visitorName = (value?: string) => cleanVisitorText(value, textKinds.visitorName)
const visitorText = (value?: string) => cleanVisitorText(value, textKinds.visitorText)
const visitorLine = (value?: string) => cleanVisitorText(value, textKinds.visitorLine)
/** A phone number with its spaces as one plain space each (a pasted number may carry others). */
const cleanPhone = (value?: string) =>
  cleanVisitorText(value, textKinds.visitorLine).replace(/\s+/g, ' ')

/** A file's name as the visitor sent it, for showing: no path, no control characters. */
export function displayName(name: string): string {
  const base = name.split(/[\\/]/).pop() ?? ''
  return (
    base
      .replace(/[\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]/g, '')
      .trim()
      .slice(-120) || 'file'
  )
}

/** Only a path on this site, without its query (which could carry personal data). */
function cleanPath(value: string | undefined): string | undefined {
  if (!value?.startsWith('/') || value.startsWith('//')) return undefined
  return value.split(/[?#]/)[0].slice(0, 200)
}

export function validateInquiry(input: InquiryInput, files: InquiryFileInput[], now = new Date()) {
  const errors: Partial<Record<string, FieldError>> = {}
  const topic = inquiryTopics.find((value) => value === input.topic) as InquiryTopic | undefined
  const office = inquiryOffices.find((value) => value === input.office) as InquiryOffice | undefined
  const typed = text(input.email, 300)
  const email = typed ? (plainEmail(typed) ?? typed) : ''
  const phone = cleanPhone(input.phone)
  // Only a translation has a day it's needed by; any other topic's is dropped.
  const neededBy = topic === 'translation' ? text(input.neededBy, 10) : ''

  if (!topic) errors.topic = 'required'
  if (topic === 'translation' && !office) errors.office = 'required'
  if (!visitorName(input.name)) errors.name = 'required'
  if (!email) errors.email = 'required'
  else if (!plainEmail(email)) errors.email = 'email'
  if (phone && (!validPhone(phone) || phone.length > textKinds.phone.max)) errors.phone = 'phone'
  if (!input.privacyAck) errors.privacyAck = 'privacy'
  if (neededBy && !validNeededBy(neededBy, now)) errors.neededBy = 'date'

  if (files.length > uploadLimits.maxFiles) errors.files = 'fileCount'
  else if (files.some((file) => file.data.length > uploadLimits.maxBytes)) errors.files = 'fileSize'
  else if (files.reduce((sum, file) => sum + file.data.length, 0) > uploadLimits.maxTotalBytes)
    errors.files = 'fileTotal'
  else if (files.some((file) => !acceptedFile(file.type, file.data))) errors.files = 'fileType'
  else {
    // A closer look (src/lib/upload-checks.ts): a real document of its type, without macros.
    const verdict = files.map((file) => inspectFile(file.type, file.data)).find((v) => v !== 'ok')
    if (verdict) errors.files = verdict
  }

  return { errors, topic, office, email, phone, neededBy }
}

/** The largest photo that's decoded: 110 megapixels, above a phone's 108 MP mode. */
export const maxImagePixels = 110_000_000

/**
 * The longest side a visitor's photo keeps (security audit M5, 17.12.2026): plenty to read any
 * document, and a JPEG this much smaller is decoded at a fraction of its size.
 */
export const maxImageSide = 8000

let decoding: Promise<unknown> = Promise.resolve()

/**
 * One visitor image at a time, across every request this server handles (M5): the largest
 * photo takes a few hundred MB while it's turned and written again, and ten at once from a few
 * visitors would take the server's memory.
 */
export function oneAtATime<T>(task: () => Promise<T>): Promise<T> {
  const run = decoding.then(task, task)
  decoding = run.catch(() => undefined)
  return run
}

/**
 * Images are decoded and written again: they lose their EXIF (phone photos carry GPS) and
 * anything else that rode along in the file; orientation is applied first, and the longest side
 * is brought to `maxImageSide`. Undefined for a file that isn't the image it says it is, or is
 * too large to decode safely.
 */
export async function cleanImage(file: InquiryFileInput): Promise<InquiryFileInput | undefined> {
  if (!file.type.startsWith('image/')) return file
  return oneAtATime(async () => {
    try {
      const image = sharp(file.data, { limitInputPixels: maxImagePixels })
      const { format } = await image.metadata()
      if (format !== (file.type === 'image/png' ? 'png' : 'jpeg')) return undefined
      const data = await image
        .rotate()
        .resize({
          width: maxImageSide,
          height: maxImageSide,
          fit: 'inside',
          withoutEnlargement: true,
        })
        .toBuffer()
      return { ...file, data }
    } catch {
      return undefined
    }
  })
}

/** Takes stored files out again, when the inquiry they came with isn't stored. */
async function removeFiles(payload: Payload, files: { id: number }[]) {
  for (const file of files) {
    await payload
      .delete({ collection: 'inquiry-files', id: file.id, overrideAccess: true })
      .catch(() => undefined)
  }
}

export async function submitInquiry(
  payload: Payload,
  /** What the wizard sent, of any shape: `parseInquiryInput` keeps what it should hold. */
  sent: unknown,
  files: InquiryFileInput[],
  now = Date.now(),
): Promise<SubmitResult> {
  const input = parseInquiryInput(sent)
  // A bot gets the same answer as a person, and nothing is stored.
  if (looksLikeSpam(input.website ?? '', Number(input.startedAt), now))
    return { ok: true, id: null }

  const { errors, topic, office, email, phone, neededBy } = validateInquiry(
    input,
    files,
    new Date(now),
  )
  if (Object.keys(errors).length > 0) return { ok: false, errors }

  const routing = await payload.findGlobal({ slug: 'inquiry-routing', depth: 0 })
  const routedTo = routeInquiry({ topic, office }, (routing.rules ?? []) as RoutingRule[])

  const course = input.course
    ? (
        await payload.find({
          collection: 'courses',
          where: { slug: { equals: input.course } },
          depth: 0,
          limit: 1,
          overrideAccess: false,
        })
      ).docs[0]
    : undefined

  const profession =
    input.profession && !course
      ? (
          await payload.find({
            collection: 'professions',
            where: { slug: { equals: input.profession } },
            depth: 0,
            limit: 1,
            overrideAccess: false,
          })
        ).docs[0]
      : undefined

  // The inquiry as it will be stored, built before any file is: a value that can't be read fails
  // here, with nothing written yet.
  const record = {
    topic,
    office: topic === 'translation' ? office : undefined,
    course: course?.id,
    profession: profession?.id,
    neededBy: neededBy ? neededByDate(neededBy) : undefined,
    name: visitorName(input.name),
    email,
    phone: phone || undefined,
    message: visitorText(input.message) || undefined,
    answers: (input.answers ?? []).slice(0, 10).map((answer) => ({
      question: visitorLine(answer.question),
      answer: cleanVisitorText(answer.answer, { ...textKinds.visitorText, max: 500 }),
    })),
    privacyAck: true,
    sourcePage: cleanPath(input.sourcePage),
    routedTo,
    status: 'new' as const,
    emailStatus: 'pending' as const,
  }

  // Every image is checked before anything is stored, so a refused file leaves nothing behind.
  const cleaned: InquiryFileInput[] = []
  for (const file of topic === 'translation' ? files : []) {
    const clean = await cleanImage(file)
    if (!clean) return { ok: false, errors: { files: 'fileType' } }
    cleaned.push(clean)
  }

  // Payload looks at a file too (a PDF it can't read is refused): then the visitor is told, and
  // the files stored so far are taken out again.
  const stored: { id: number }[] = []
  try {
    for (const clean of cleaned) {
      stored.push(
        await payload.create({
          collection: 'inquiry-files',
          // The visitor's name for the file is kept as text only; on disk and in its address the
          // file has a random name with the extension of its checked type.
          data: { originalName: displayName(clean.name) },
          file: {
            data: clean.data,
            mimetype: clean.type,
            name: `${randomUUID()}.${storedExtension(clean.type, uploadLimits.types)}`,
            size: clean.data.length,
          },
          overrideAccess: true,
        }),
      )
    }
  } catch (error) {
    await removeFiles(payload, stored)
    if (!(error instanceof ValidationError)) throw error
    return { ok: false, errors: { files: 'fileType' } }
  }

  let inquiry: { id: number }
  try {
    inquiry = await payload.create({
      collection: 'inquiries',
      data: { ...record, files: stored.map((file) => file.id) },
      overrideAccess: true,
    })
  } catch (error) {
    // No inquiry, so no files: nothing a visitor sent stays without the inquiry it came with.
    await removeFiles(payload, stored)
    throw error
  }

  return { ok: true, id: inquiry.id }
}

/** Queues the inquiry's emails; returns the job ids so the caller can run them at once. */
export async function queueInquiryEmails(payload: Payload, inquiry: number) {
  const jobs = await Promise.all([
    payload.jobs.queue({ task: 'sendInquiryNotification', input: { inquiry } }),
    payload.jobs.queue({ task: 'sendInquiryConfirmation', input: { inquiry } }),
  ])
  return jobs.map((job) => job.id)
}
