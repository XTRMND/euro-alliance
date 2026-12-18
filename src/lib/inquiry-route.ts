import config from '@payload-config'
import { after } from 'next/server'
import { getPayload } from 'payload'
import { clientIp } from './client-ip'
import { readInquiryForm, type SendInquiryResult } from './inquiry-form'
import { rateLimiter } from './inquiries'
import { fromElsewhere } from './origins'
import { queueInquiryEmails, type SubmitResult, submitInquiry } from './inquiry-submit'
import { uploadGuard, uploadStatus } from './upload-guard'

// POST /api/inquiry, the contact wizard's form (docs/motion.md § 9; security audit H1): stores
// the inquiry, then sends its emails after the response, through jobs that retry a failed send.
// Five inquiries per address in ten minutes, per app instance; large forms also count against the
// upload window (src/lib/upload-guard.ts), which the proxy checked while the form went to a
// server action. Only the site's own pages may send it, as Next allowed a server action: another
// site's page could otherwise make its visitors send inquiries, each from their own address.

const allow = rateLimiter(5, 10 * 60 * 1000)
const guard = uploadGuard()

const json = (result: SendInquiryResult, status = 200) =>
  Response.json(result, { status, headers: { 'Cache-Control': 'no-store' } })

export async function POST(request: Request): Promise<Response> {
  if (fromElsewhere(request.headers)) return new Response(null, { status: 403 })
  const ip = clientIp(request.headers.get('x-forwarded-for'))
  const verdict = guard(request.headers.get('content-length'), ip)
  if (verdict !== 'ok') {
    return new Response(null, {
      status: uploadStatus[verdict],
      headers: verdict === 'busy' || verdict === 'tooMany' ? { 'Retry-After': '120' } : {},
    })
  }
  if (!allow(ip)) return json({ ok: false, errors: { form: 'tooMany' } })

  const contentType = request.headers.get('content-type') ?? ''
  if (!contentType.toLowerCase().startsWith('multipart/form-data') || !request.body) {
    return json({ ok: false, errors: { form: 'required' } } as SubmitResult, 400)
  }
  const form = await readInquiryForm(request.body, contentType)
  if ('refused' in form) {
    const errors = form.refused === 'form' ? { form: 'required' } : { files: form.refused }
    return json({ ok: false, errors } as SubmitResult)
  }

  const payload = await getPayload({ config })
  const result = await submitInquiry(payload, form.input, form.files)
  if (result.ok && result.id !== null) {
    const jobs = await queueInquiryEmails(payload, result.id)
    after(async () => {
      for (const id of jobs) await payload.jobs.runByID({ id })
    })
  }
  return json(result)
}
