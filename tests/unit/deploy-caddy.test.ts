import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'

// Staging's and production's edge proxies each carry the request-body limits (deploy/README.md,
// «Request limits»). The two copies must stay the same, or one server takes bodies the other refuses.
const snippet = (file: string) => {
  const text = readFileSync(file, 'utf8')
  const found = text.match(/^\(body_limits\) \{\n[\s\S]*?\n\}$/m)
  if (!found) throw new Error(`no (body_limits) snippet in ${file}`)
  return found[0]
}

const staging = readFileSync('deploy/edge/Caddyfile', 'utf8')
const production = readFileSync('deploy/edge-production/Caddyfile', 'utf8')
const withoutComments = (text: string) => text.replace(/^\s*#.*$/gm, '')

describe('edge proxies', () => {
  it('have the same request-body limits on staging and production', () => {
    expect(snippet('deploy/edge-production/Caddyfile')).toBe(snippet('deploy/edge/Caddyfile'))
  })

  it('import the limits in every block that reaches the app', () => {
    expect(staging).toMatch(/\(staging\) \{\n\timport body_limits\n/)
    expect(production).toMatch(/\(site\) \{\n\timport origin_tls\n\timport body_limits\n/)
  })

  it('keep the production site public: no basic auth and no noindex header', () => {
    const block = (name: string) =>
      withoutComments(production).match(new RegExp(`^${name} \\{\\n[\\s\\S]*?\\n\\}$`, 'm'))?.[0]
    for (const name of ['\\(site\\)', 'euro-alliance\\.net']) {
      expect(block(name)).toBeDefined()
      expect(block(name)).not.toMatch(/basic_auth|X-Robots-Tag|import staging/)
    }
    expect(withoutComments(production)).not.toMatch(/basic_auth|import staging/)
  })

  it('keep the admin host out of search engines', () => {
    expect(production).toMatch(
      /cms\.euro-alliance\.net \{\n\theader X-Robots-Tag "noindex, nofollow"\n/,
    )
  })

  it('pass on only the visitor Cloudflare names, and serve the origin certificate', () => {
    const code = withoutComments(production)
    expect(code).toMatch(/client_ip_headers CF-Connecting-IP/)
    expect(code.match(/header_up X-Forwarded-For \{client_ip\}/g)).toHaveLength(2)
    for (const host of [
      'euro-alliance\\.net',
      'www\\.euro-alliance\\.net',
      'cms\\.euro-alliance\\.net',
      'crm\\.euro-alliance\\.net',
    ]) {
      const block = code.match(new RegExp(`^${host} \\{\\n[\\s\\S]*?\\n\\}$`, 'm'))?.[0] ?? ''
      expect(block).toMatch(/import (origin_tls|site)/)
    }
    // Authenticated Origin Pulls: only our own zone's client certificate gets in.
    const tls = code.match(/^\(origin_tls\) \{\n[\s\S]*?\n\}$/m)?.[0] ?? ''
    expect(tls).toMatch(/mode require_and_verify/)
    expect(tls).toMatch(/trust_pool file \/etc\/caddy\/certs\/origin-pull-ca\.pem/)
  })
})
