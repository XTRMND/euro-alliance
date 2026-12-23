import Busboy from 'busboy'
import { uploadLimits } from './inquiries'
import type { InquiryFileInput, SubmitResult } from './inquiry-submit'

// The contact wizard's form, read as it arrives (security audit H1, 17.12.2026). Until v0.97.14
// it went to a server action: Next read the whole body first, up to 205 MB, and the proxy kept a
// copy of it for the action (`proxyClientMaxBodySize`), so any page took 205 MB twice. Now it goes
// to /api/inquiry, which the proxy leaves alone, and the reading stops at the first file past
// 20 MB, the eleventh file, the files past 95 MB together (Cloudflare's limit, v0.103.0), or
// anything the wizard doesn't send.

export type SendInquiryResult = SubmitResult | { ok: false; errors: { form: 'tooMany' } }

export type InquiryForm =
  | { input: unknown; files: InquiryFileInput[] }
  | { refused: 'fileCount' | 'fileSize' | 'fileTotal' | 'form' }

/** The form's own field: the wizard's answers as JSON. A few KB; more is not the wizard's. */
export const inquiryFieldBytes = 64 * 1024

export function readInquiryForm(
  body: ReadableStream<Uint8Array>,
  contentType: string,
  limits = {
    maxFiles: uploadLimits.maxFiles,
    maxBytes: uploadLimits.maxBytes,
    maxTotalBytes: uploadLimits.maxTotalBytes,
  },
): Promise<InquiryForm> {
  return new Promise((resolve) => {
    let input: unknown = {}
    const files: InquiryFileInput[] = []
    let total = 0
    const reader = body.getReader()
    let done = false
    const finish = (result: InquiryForm) => {
      if (done) return
      done = true
      // Stop reading what's still coming: nothing after a refusal is kept.
      if ('refused' in result) reader.cancel().catch(() => {})
      resolve(result)
    }

    let parser: Busboy.Busboy
    try {
      parser = Busboy({
        headers: { 'content-type': contentType },
        limits: {
          files: limits.maxFiles,
          // Busboy stops a file once it reaches its limit: one byte more is what's refused.
          fileSize: limits.maxBytes + 1,
          fields: 1,
          fieldSize: inquiryFieldBytes,
          // The form's field, its files and one more, so a file too many is told as such.
          parts: limits.maxFiles + 2,
          headerPairs: 10,
        },
      })
    } catch {
      return finish({ refused: 'form' })
    }

    parser.on('field', (name, value, info) => {
      if (name !== 'inquiry' || info.valueTruncated) return finish({ refused: 'form' })
      try {
        input = JSON.parse(value)
      } catch {
        finish({ refused: 'form' })
      }
    })
    parser.on('file', (name, stream, info) => {
      if (name !== 'files') {
        stream.resume()
        return finish({ refused: 'form' })
      }
      const chunks: Buffer[] = []
      stream.on('data', (chunk: Buffer) => {
        total += chunk.length
        if (total > limits.maxTotalBytes) return finish({ refused: 'fileTotal' })
        chunks.push(chunk)
      })
      stream.on('limit', () => finish({ refused: 'fileSize' }))
      stream.on('end', () => {
        const data = Buffer.concat(chunks)
        // An empty file input sends a part with no name and no bytes.
        if (data.length > 0) files.push({ name: info.filename, type: info.mimeType, data })
      })
    })
    parser.on('filesLimit', () => finish({ refused: 'fileCount' }))
    parser.on('fieldsLimit', () => finish({ refused: 'form' }))
    parser.on('partsLimit', () => finish({ refused: 'form' }))
    parser.on('error', () => finish({ refused: 'form' }))
    parser.on('close', () => finish({ input, files }))

    // The body into the parser, a chunk at a time, as fast as the parser takes it.
    const settled = () =>
      new Promise<void>((next) => {
        parser.once('drain', next)
        parser.once('close', next)
        parser.once('error', next)
      })
    void (async () => {
      try {
        while (!done) {
          const { done: ended, value } = await reader.read()
          if (ended) break
          if (!parser.write(value)) await settled()
        }
        if (!done) parser.end()
      } catch {
        finish({ refused: 'form' })
      }
    })()
  })
}
