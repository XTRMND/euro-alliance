import { type NextRequest, NextResponse } from 'next/server'
import { Pool } from 'pg'
import { measurementIdOf } from '@/lib/analytics'
import { hasMarketing, marketingConfigOf } from '@/lib/marketing'
import { clientIp } from '@/lib/client-ip'
import {
  fromTransliterated,
  isFixedPage,
  isSitePath,
  itemPageOf,
  legacyNewsQuery,
  normalizePath,
  staticRedirects,
  withCurrentQuery,
  withoutEnglish,
} from '@/lib/redirects'
import { routes } from '@/lib/routes'
import { previewHeader, previewTarget } from '@/lib/preview'
import { contentSecurityPolicy, createNonce, nonceHeader } from '@/lib/security-headers'
import { liveSession, sessionClaims } from '@/lib/session-token'
import { apiFormStatus, isApiForm, isUpload, uploadGuard, uploadStatus } from '@/lib/upload-guard'
import { fromElsewhere } from '@/lib/origins'
import { signInGuard, signInWindowMs } from '@/lib/sign-in-guard'
import { firstUserAllowed, makesFirstUser } from '@/lib/first-user'
import { sitePathOrHttps } from '@/lib/link-schemes'

// Old addresses (docs/content-import.md § 5): a single 301 to the new page (302 for the English
// copies under /en until the English site exists), whatever the case and
// with or without a trailing slash (next.config's redirects can't ignore case, and Next's own
// trailing-slash redirect would add a hop: skipTrailingSlashRedirect is on). Pages of the new site
// pass straight through (a course's, profession's or article's address only when no redirect was
// stored for it); anything else is looked up in the fixed map, then in the `redirects`
// collection, and otherwise gets the 404 page. The collection is read once a minute at most, with
// its own small pool: the proxy doesn't load Payload.
// Every page it lets through, the site's and the admin's, gets a Content-Security-Policy with a
// fresh nonce (src/lib/security-headers.ts): on the request, where Next reads it to put on its
// scripts, and on the response.
// A form with files is stopped here when it's too large, or when too much is already on its way
// in (src/lib/upload-guard.ts): before its body is read into memory.
// Payload's API passes through for one thing only: a form sent to it is refused when it's large
// and unsigned, or larger than a file may be (v0.29.1). Nothing else about an API request changes.

const guard = uploadGuard()
const signIn = signInGuard()

const pool = process.env.DATABASE_URL
  ? new Pool({ connectionString: process.env.DATABASE_URL, max: 2 })
  : null

let stored: { at: number; map: Map<string, string> } | null = null

async function storedRedirects(): Promise<Map<string, string>> {
  if (stored && Date.now() - stored.at < 60_000) return stored.map
  try {
    const { rows } = await pool!.query<{ from: string; to: string }>(
      'select "from", "to" from redirects',
    )
    stored = { at: Date.now(), map: new Map(rows.map((row) => [row.from, row.to])) }
  } catch (error) {
    // Without the table (before its migration) or the database, no stored redirects.
    console.error('Redirects: could not read the collection.', error)
    stored = { at: Date.now(), map: stored?.map ?? new Map() }
  }
  return stored.map
}

/**
 * Where an address that isn't a page as written goes, and how, in one hop:
 * - an old site's address, from the fixed map or the `redirects` collection: 301;
 * - a staging address from before v0.35.0 (/kursove/…, Trello #30), with its query: 301;
 * - a page of the new site in another case or with a trailing slash (/Vouchers, /News?page=2, the
 *   old site's capitalised addresses that are the new pages now), with its query: 301, or 308
 *   when only the slash differs, as before;
 * - 302 instead for the English copies (/en/…), which point at the Bulgarian page only until the
 *   English site exists (the user's decision, 02.11.2026).
 */
async function redirectFor(
  pathname: string,
  search: string,
): Promise<{ target: string; status: 301 | 302 | 308 } | undefined> {
  const english = normalizePath(pathname)
  const path = withoutEnglish(english)
  const status = path === english ? 301 : 302
  // /en on its own is the old English homepage.
  if (path === '/' && english !== '/') return { target: '/', status }
  if (path === routes.farmers()) return { target: routes.farmersProfession() + search, status }
  const old = staticRedirects[path] ?? (pool ? (await storedRedirects()).get(path) : undefined)
  if (old) return { target: old, status }
  const legacyNews =
    path === routes.news() && (status === 302 || pathname.replace(/\/+$/, '') !== path)
  const query = legacyNews ? legacyNewsQuery(search) : withCurrentQuery(search)
  const staging = fromTransliterated(path)
  if (staging) return { target: staging + query, status }
  if (isSitePath(path)) {
    const onlySlash = status === 301 && pathname.replace(/\/+$/, '') === path
    return { target: path + query, status: onlySlash ? 308 : status }
  }
  return undefined
}

/** The page, with a Content-Security-Policy whose nonce Next puts on its scripts. */
function withPolicy(request: NextRequest) {
  const nonce = createNonce()
  // The admin's live preview frame: a page of the site with `?preview=` (src/lib/preview.ts). It
  // may be shown in a frame by this origin (the admin); everything else by no one.
  const preview =
    !request.nextUrl.pathname.startsWith('/admin') &&
    previewTarget(request.nextUrl.searchParams) !== undefined
  const policy = contentSecurityPolicy({
    nonce,
    dev: process.env.NODE_ENV === 'development',
    analytics: Boolean(measurementIdOf(process.env.GA4_MEASUREMENT_ID)),
    marketing: hasMarketing(marketingConfigOf(process.env)),
    framedBySelf: preview,
  })
  const headers = new Headers(request.headers)
  headers.set(nonceHeader, nonce)
  // The marker goes on as a header for the readers (src/lib/preview-request.ts), which honour it
  // for a signed-in editor only; a header of that name sent from outside is dropped.
  headers.delete(previewHeader)
  if (preview) headers.set(previewHeader, request.nextUrl.searchParams.toString())
  headers.set('Content-Security-Policy', policy)
  const response = NextResponse.next({ request: { headers } })
  response.headers.set('Content-Security-Policy', policy)
  if (preview) response.headers.set('X-Frame-Options', 'SAMEORIGIN')
  return response
}

export async function proxy(request: NextRequest) {
  const { pathname, search } = request.nextUrl
  // The first account only where the server allows it (src/lib/first-user.ts).
  if (makesFirstUser(pathname) && !firstUserAllowed()) {
    return pathname.startsWith('/api/')
      ? NextResponse.json({ errors: [{ message: 'Not allowed.' }] }, { status: 403 })
      : new NextResponse(null, { status: 404 })
  }
  if (pathname.startsWith('/api/')) {
    if (!signIn(request.method, pathname, clientIp(request.headers.get('x-forwarded-for')))) {
      return NextResponse.json(
        { errors: [{ message: 'Твърде много опити за вход. Опитайте пак след 15 минути.' }] },
        { status: 429, headers: { 'Retry-After': String(signInWindowMs / 1000) } },
      )
    }
    // A request another origin's page sent goes on without the session (src/lib/origins.ts).
    const elsewhere = request.headers.has('cookie') && fromElsewhere(request.headers)
    if (isApiForm(request.method, request.headers.get('content-type'))) {
      // The session is asked about only when the size needs one, and only then is the database
      // asked whether it's still live (security audit, Lows).
      const length = request.headers.get('content-length')
      let status = apiFormStatus(length, true)
      if (!status && apiFormStatus(length, false)) {
        const claims = sessionClaims({
          cookie: elsewhere ? null : request.headers.get('cookie'),
          authorization: request.headers.get('authorization'),
        })
        status = apiFormStatus(
          length,
          await liveSession(claims, pool ? (sql, values) => pool.query(sql, values) : undefined),
        )
      }
      if (status) return new NextResponse(null, { status })
    }
    if (elsewhere) {
      const headers = new Headers(request.headers)
      headers.delete('cookie')
      return NextResponse.next({ request: { headers } })
    }
    return NextResponse.next()
  }
  // Not the admin's own forms: its editors are signed in.
  if (
    !pathname.startsWith('/admin') &&
    isUpload(request.method, request.headers.get('content-type'))
  ) {
    const verdict = guard(
      request.headers.get('content-length'),
      clientIp(request.headers.get('x-forwarded-for')),
    )
    if (verdict !== 'ok') {
      return new NextResponse(null, {
        status: uploadStatus[verdict],
        headers: verdict === 'busy' || verdict === 'tooMany' ? { 'Retry-After': '120' } : {},
      })
    }
  }
  if (isFixedPage(pathname) || pathname === '/admin' || pathname.startsWith('/admin/')) {
    return withPolicy(request)
  }
  // A course, profession or article by its slug is its page, unless its address was redirected by
  // hand once nothing was shown there (a merged profession, a changed slug): then the redirect.
  if (itemPageOf(pathname)) {
    const stored = pool ? (await storedRedirects()).get(pathname) : undefined
    if (stored && sitePathOrHttps(stored)) {
      return NextResponse.redirect(new URL(stored, request.url), 301)
    }
    return withPolicy(request)
  }

  const redirect = await redirectFor(pathname, search)
  // A target stored before the admin checked it is never another site (security audit, Lows).
  if (redirect && sitePathOrHttps(redirect.target)) {
    return NextResponse.redirect(new URL(redirect.target, request.url), redirect.status)
  }

  // Anything else gets the 404 page.
  return withPolicy(request)
}

export const config = {
  // Not the framework's files or the files in public/. Payload's API only for its forms.
  matcher: [
    // The files in public/ and the two generated ones, each by its whole name: a prefix left
    // /iconx or /sitemap-old (the 404 page) without a CSP (security audit, Lows).
    '/((?!_next/|api/|fonts/|logos/|(?:icon\\.svg|icon-32\\.png|apple-touch-icon\\.png|robots\\.txt|sitemap\\.xml)$).*)',
    // All of /api but the wizard's form, which reads its own body as it arrives (H1).
    '/api/((?!inquiry$).*)',
  ],
}
