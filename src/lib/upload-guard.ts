import { rateLimiter, uploadLimits } from './inquiries'

// The door for uploads (src/proxy.ts). A server action's files are read into memory before any
// of its own checks run, so the size of what's on its way in is limited here, from the request's
// headers alone, before the body is read: one request's size, how many large requests an address
// may send, and how much all addresses together may send at once.

const MB = 1024 * 1024

export const uploadBudget = {
  /** One request: the files, at most 95 MB together, and the form (src/lib/inquiry-form.ts). */
  requestBytes: uploadLimits.maxTotalBytes + 1 * MB,
  /** Above this a request counts as an upload. */
  largeBytes: 1 * MB,
  /** Large requests per address in ten minutes: above the wizard's own five, so it answers first. */
  perAddress: 8,
  /**
   * What all addresses together may send within the window: two full requests. The wizard's form
   * is held once while it's read (/api/inquiry, v0.97.14), and the container has 1 GB (H1).
   */
  windowBytes: 2 * (uploadLimits.maxTotalBytes + 1 * MB),
  windowMs: 2 * 60 * 1000,
}

export type UploadVerdict = 'ok' | 'lengthRequired' | 'tooLarge' | 'tooMany' | 'busy'

export const uploadStatus: Record<Exclude<UploadVerdict, 'ok'>, number> = {
  lengthRequired: 411,
  tooLarge: 413,
  tooMany: 429,
  busy: 503,
}

/** Whether a request brings a form with files: a multipart POST. */
export function isUpload(method: string, contentType: string | null): boolean {
  return method === 'POST' && (contentType ?? '').toLowerCase().startsWith('multipart/form-data')
}

export function uploadGuard(budget = uploadBudget) {
  const allow = rateLimiter(budget.perAddress, 10 * 60 * 1000)
  let recent: { at: number; bytes: number; address: string }[] = []

  return (contentLength: string | null, address: string, now = Date.now()): UploadVerdict => {
    const bytes = contentLength === null ? NaN : Number(contentLength)
    if (!Number.isInteger(bytes) || bytes < 0) return 'lengthRequired'
    if (bytes > budget.requestBytes) return 'tooLarge'
    if (bytes <= budget.largeBytes) return 'ok'

    recent = recent.filter((upload) => now - upload.at < budget.windowMs)
    // What's on its way is what the requests declared, which a slow sender needn't send: so one
    // address may hold at most one full request's share of the window (M6), and filling it
    // takes several.
    const mine = recent
      .filter((upload) => upload.address === address)
      .reduce((sum, upload) => sum + upload.bytes, 0)
    if (mine + bytes > budget.requestBytes) return 'tooMany'
    const onTheWay = recent.reduce((sum, upload) => sum + upload.bytes, 0)
    if (onTheWay + bytes > budget.windowBytes) return 'busy'
    if (!allow(address, now)) return 'tooMany'
    recent.push({ at: now, bytes, address })
    return 'ok'
  }
}

// Payload's API (/api/…). Its forms are multipart too, the sign-in form among them, and Payload
// reads a request's whole body before it asks who sent it. So here: a form without a session
// Payload signed is small (a sign-in, a password reset), and a signed-in one is one file and its
// fields at most.

export const apiBudget = {
  /** Without a session: fields only. */
  anonymousBytes: 100 * 1024,
  /** With one: a file of 20 MB (src/lib/files.ts, payload.config.ts) and the form. */
  signedBytes: 21 * MB,
}

/** Whether a request to the API brings a multipart body. */
export function isApiForm(method: string, contentType: string | null): boolean {
  return (
    ['POST', 'PATCH', 'PUT'].includes(method) &&
    (contentType ?? '').toLowerCase().startsWith('multipart/form-data')
  )
}

/** The status to refuse an API form with, or nothing when it may pass. */
export function apiFormStatus(
  contentLength: string | null,
  signedIn: boolean,
  budget = apiBudget,
): 401 | 411 | 413 | undefined {
  const bytes = contentLength === null ? NaN : Number(contentLength)
  if (!Number.isInteger(bytes) || bytes < 0) return 411
  if (bytes > budget.signedBytes) return 413
  if (bytes > budget.anonymousBytes && !signedIn) return 401
  return undefined
}
