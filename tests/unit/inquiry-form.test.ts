import { describe, expect, it } from 'vitest'
import { unstable_doesMiddlewareMatch } from 'next/experimental/testing/server'
import { inquiryFieldBytes, readInquiryForm } from '@/lib/inquiry-form'
import { config } from '@/proxy'

// Security audit H1 (17.12.2026): the wizard's form, read as it arrives. Values are fake.

// The form as bytes first, as a request brings it: undici's own FormData stream keeps writing
// after the reader cancels it, which a real request's body doesn't.
const read = async (form: FormData, limits = { maxFiles: 3, maxBytes: 10, maxTotalBytes: 25 }) => {
  const encoded = new Response(form)
  const type = encoded.headers.get('content-type')!
  const body = new Response(await encoded.arrayBuffer()).body!
  return readInquiryForm(body, type, limits)
}
const file = (name: string, bytes: number) =>
  new File([new Uint8Array(bytes).fill(65)], name, { type: 'application/pdf' })

describe('the wizard’s form', () => {
  it('gives the answers and the files, each as it was sent', async () => {
    const form = new FormData()
    form.append('inquiry', JSON.stringify({ topic: 'translation', name: 'Test person A' }))
    form.append('files', file('a.pdf', 10))
    form.append('files', file('b.pdf', 3))
    const result = await read(form)
    expect(result).toMatchObject({ input: { topic: 'translation', name: 'Test person A' } })
    expect('files' in result && result.files.map((f) => [f.name, f.type, f.data.length])).toEqual([
      ['a.pdf', 'application/pdf', 10],
      ['b.pdf', 'application/pdf', 3],
    ])
  })

  it('reads a form without files', async () => {
    const form = new FormData()
    form.append('inquiry', JSON.stringify({ topic: 'other' }))
    expect(await read(form)).toEqual({ input: { topic: 'other' }, files: [] })
  })

  it('stops at a file past its size, and at one file too many', async () => {
    const big = new FormData()
    big.append('inquiry', '{}')
    big.append('files', file('a.pdf', 11))
    expect(await read(big)).toEqual({ refused: 'fileSize' })

    const many = new FormData()
    many.append('inquiry', '{}')
    for (let i = 0; i < 4; i++) many.append('files', file(`${i}.pdf`, 1))
    expect(await read(many)).toEqual({ refused: 'fileCount' })
  })

  it('stops once the files together pass their total, each within its own size', async () => {
    const within = new FormData()
    within.append('inquiry', '{}')
    for (let i = 0; i < 2; i++) within.append('files', file(`${i}.pdf`, 10))
    expect(await read(within)).toMatchObject({ files: [{ name: '0.pdf' }, { name: '1.pdf' }] })

    const past = new FormData()
    past.append('inquiry', '{}')
    for (let i = 0; i < 3; i++) past.append('files', file(`${i}.pdf`, 10))
    expect(await read(past)).toEqual({ refused: 'fileTotal' })
  })

  it('refuses what the wizard doesn’t send', async () => {
    const other = new FormData()
    other.append('inquiry', '{}')
    other.append('extra', 'x')
    expect(await read(other)).toEqual({ refused: 'form' })

    const otherFile = new FormData()
    otherFile.append('attachment', file('a.pdf', 1))
    expect(await read(otherFile)).toEqual({ refused: 'form' })

    const notJson = new FormData()
    notJson.append('inquiry', '{')
    expect(await read(notJson)).toEqual({ refused: 'form' })

    const long = new FormData()
    long.append('inquiry', JSON.stringify({ message: 'x'.repeat(inquiryFieldBytes) }))
    expect(await read(long)).toEqual({ refused: 'form' })
  })

  it('refuses a body that isn’t a form', async () => {
    const request = new Request('http://localhost/api/inquiry', { method: 'POST', body: '{}' })
    expect(await readInquiryForm(request.body!, 'application/json')).toEqual({ refused: 'form' })
  })

  it('isn’t read by the proxy first, unlike the rest of the API', () => {
    const matches = (url: string) => unstable_doesMiddlewareMatch({ config, url })
    expect(matches('/api/inquiry')).toBe(false)
    expect(matches('/api/inquiries')).toBe(true)
    expect(matches('/api/inquiry-files/file/a.pdf')).toBe(true)
    expect(matches('/api/users/login')).toBe(true)
  })
})
