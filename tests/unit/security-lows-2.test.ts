import { createHmac } from 'node:crypto'
import { describe, expect, it } from 'vitest'
import { mediaTypes } from '@/collections/Media'
import { mediaHeaders } from '@/lib/files'
import { liveSession, sessionClaims, signingKey } from '@/lib/session-token'

// Security audit, Lows (17.12.2026), part 2.

describe('a session’s claims', () => {
  const secret = 'test-secret'
  const now = Date.UTC(2026, 11, 17)
  const part = (value: object) => Buffer.from(JSON.stringify(value)).toString('base64url')
  const token = (claims: object) => {
    const signed = `${part({ alg: 'HS256', typ: 'JWT' })}.${part({ exp: now / 1000 + 60, ...claims })}`
    return `${signed}.${createHmac('sha256', signingKey(secret)).update(signed).digest('base64url')}`
  }
  const from = (value: string) => ({ cookie: `payload-token=${value}`, authorization: null })

  it('name the account and the session', () => {
    expect(sessionClaims(from(token({ id: 7, sid: 'abc' })), secret, now)).toEqual({
      id: 7,
      sid: 'abc',
    })
    expect(sessionClaims(from(token({ id: 7 })), secret, now)).toEqual({ id: 7 })
    expect(sessionClaims(from(token({ sid: 'abc' })), secret, now)).toBeUndefined()
  })
})

describe('a signed session', () => {
  const rows = (count: number) => async () => ({ rowCount: count })

  it('opens the door only while its account still holds it', async () => {
    expect(await liveSession({ id: 7, sid: 'abc' }, rows(1))).toBe(true)
    expect(await liveSession({ id: 7, sid: 'abc' }, rows(0))).toBe(false)
    expect(await liveSession(undefined, rows(1))).toBe(false)
  })

  it('asks the database by session and account, and stays shut when it can’t', async () => {
    const asked: unknown[][] = []
    await liveSession({ id: '7', sid: 'abc' }, async (_sql, values) => {
      asked.push(values)
      return { rowCount: 1 }
    })
    expect(asked).toEqual([['abc', 7]])
    expect(
      await liveSession({ id: 7, sid: 'abc' }, async () => {
        throw new Error('down')
      }),
    ).toBe(false)
  })

  it('stands on its signature without sessions or a database', async () => {
    expect(await liveSession({ id: 7 }, rows(0))).toBe(true)
    expect(await liveSession({ id: 7, sid: 'abc' }, undefined)).toBe(true)
  })
})

describe('«Медия»', () => {
  it('takes pictures the site can draw, and PDFs, not SVG', () => {
    expect(mediaTypes).toContain('image/jpeg')
    expect(mediaTypes).toContain('application/pdf')
    expect(mediaTypes.some((type) => type.includes('svg') || type.endsWith('*'))).toBe(false)
  })

  it('serves a picture that runs nothing when opened, and a PDF as «Файлове» does', () => {
    const picture = mediaHeaders(new Headers({ 'Content-Type': 'image/svg+xml' }))
    expect(picture.get('Content-Security-Policy')).toContain('sandbox')
    expect(picture.get('Content-Security-Policy')).toContain("default-src 'none'")
    expect(picture.get('X-Content-Type-Options')).toBe('nosniff')
    const pdf = mediaHeaders(new Headers({ 'Content-Type': 'application/pdf' }))
    expect(pdf.get('Content-Disposition')).toBe('inline')
    expect(pdf.get('Content-Security-Policy')).toBe("default-src 'none'; frame-ancestors 'none'")
  })
})
