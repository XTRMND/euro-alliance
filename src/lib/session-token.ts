import { createHash, createHmac, timingSafeEqual } from 'node:crypto'

// Whether a request carries a session Payload itself signed, checked without loading Payload
// (src/proxy.ts): the door for large uploads to /api, which Payload would otherwise read into
// memory before it asks who is sending them. It only opens the door; Payload still decides what
// the account may do. Payload signs its token with HS256 and a key made from PAYLOAD_SECRET
// (payload/dist/index.js: sha256, hex, the first 32 characters); if that ever changes, signed-in
// uploads are refused here and tests/e2e/admin.spec.ts fails.

const cookieName = 'payload-token'

function tokenOf(cookie: string | null, authorization: string | null): string | undefined {
  const header = /^(?:JWT|Bearer)\s+(\S+)$/i.exec(authorization ?? '')?.[1]
  if (header) return header
  for (const part of (cookie ?? '').split(';')) {
    const at = part.indexOf('=')
    if (at > 0 && part.slice(0, at).trim() === cookieName) return part.slice(at + 1).trim()
  }
  return undefined
}

export function signingKey(secret: string): string {
  return createHash('sha256').update(secret).digest('hex').slice(0, 32)
}

/** Who a session Payload signed belongs to, and which of their sessions it is. */
export type SessionClaims = { id: number | string; sid?: string }

/** The claims of a token Payload signed and that hasn't expired, or nothing. */
export function sessionClaims(
  headers: { cookie: string | null; authorization: string | null },
  secret = process.env.PAYLOAD_SECRET ?? '',
  now = Date.now(),
): SessionClaims | undefined {
  const token = tokenOf(headers.cookie, headers.authorization)
  if (!token || !secret) return undefined
  const parts = token.split('.')
  if (parts.length !== 3) return undefined
  const [head, body, signature] = parts as [string, string, string]
  try {
    const { alg } = JSON.parse(Buffer.from(head, 'base64url').toString()) as { alg?: string }
    if (alg !== 'HS256') return undefined
    const expected = createHmac('sha256', signingKey(secret)).update(`${head}.${body}`).digest()
    const given = Buffer.from(signature, 'base64url')
    if (given.length !== expected.length || !timingSafeEqual(given, expected)) return undefined
    const { exp, id, sid } = JSON.parse(Buffer.from(body, 'base64url').toString()) as {
      exp?: number
      id?: number | string
      sid?: string
    }
    if (typeof exp !== 'number' || exp * 1000 <= now || id === undefined) return undefined
    return { id, ...(typeof sid === 'string' ? { sid } : {}) }
  } catch {
    return undefined
  }
}

export function signedSession(
  headers: { cookie: string | null; authorization: string | null },
  secret = process.env.PAYLOAD_SECRET ?? '',
  now = Date.now(),
): boolean {
  return sessionClaims(headers, secret, now) !== undefined
}

/**
 * Whether a signed session is still one of its account's (security audit, Lows): signing out,
 * or an admin ending the account's sessions, deletes it from `users_sessions` before its token
 * expires. Without a database to ask (local work without DATABASE_URL) the signature stands.
 */
export async function liveSession(
  claims: SessionClaims | undefined,
  query: ((sql: string, values: unknown[]) => Promise<{ rowCount: number | null }>) | undefined,
): Promise<boolean> {
  if (!claims) return false
  if (!claims.sid || !query) return true
  try {
    const { rowCount } = await query(
      'select 1 from users_sessions where id = $1 and _parent_id = $2 and expires_at > now() limit 1',
      [claims.sid, Number(claims.id)],
    )
    return (rowCount ?? 0) > 0
  } catch {
    return false
  }
}
