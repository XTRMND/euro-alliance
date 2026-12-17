// Where a signed-in request to the API may come from (security audit M2, 17.12.2026). The
// session cookie is SameSite=Lax, and a «site» is the whole domain: crm.euro-alliance.net and
// staging.euro-alliance.net are the same site as the admin's own name, so their pages could send
// requests with it. The proxy (src/proxy.ts) drops the cookie from an API request another origin
// sent: by its Origin header, or without one, by the browser's Sec-Fetch-Site. Requests without
// either aren't a browser's, and a forged request needs a browser.

/** Whether a request comes from a page of another origin than its own host. */
export function fromElsewhere(headers: Headers): boolean {
  const origin = headers.get('origin')
  if (origin) {
    try {
      return new URL(origin).host !== headers.get('host')
    } catch {
      // «null»: a sandboxed frame, a file, a redirect from elsewhere.
      return true
    }
  }
  return headers.get('sec-fetch-site') === 'cross-site'
}

type Env = Record<string, string | undefined>

/** The session cookie is sent over HTTPS only, wherever the site is served over HTTPS. */
export const secureCookies = (env: Env = process.env) =>
  (env.NEXT_PUBLIC_SITE_URL ?? '').startsWith('https://')
