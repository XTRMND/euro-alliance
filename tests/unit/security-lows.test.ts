import { describe, expect, it } from 'vitest'
import { unstable_doesMiddlewareMatch } from 'next/experimental/testing/server'
import { smtpTransport } from '@/lib/email'
import { safeHref, sitePathOrHttps } from '@/lib/link-schemes'
import { weakSecrets } from '@/lib/secrets'
import { securityHeaders } from '@/lib/security-headers'
import { config } from '@/proxy'

// Security audit, Lows (17.12.2026).

describe('a link written in the admin', () => {
  it('goes to a web page, an e-mail, a phone number, a page of the site or a place on it', () => {
    for (const ok of [
      'https://example.test/a',
      'http://example.test',
      'mailto:a@example.test',
      'tel:+3590',
      '/courses/a',
      '#top',
      '?page=2',
    ])
      expect(safeHref(ok), ok).toBe(true)
  })

  it('doesn’t run anything or leave for a site the browser reads from its slashes', () => {
    for (const bad of [
      'javascript:alert(1)',
      ' java\tscript:alert(1)',
      'data:text/html,x',
      'vbscript:x',
      '//example.test',
      '/\\example.test',
      'ms-msdt:x',
      'file:///C:/a',
      '',
      null,
    ])
      expect(safeHref(bad), String(bad)).toBe(false)
  })

  it('as a redirect, is a path of the site or an https address', () => {
    expect(sitePathOrHttps('/novini/a')).toBe(true)
    expect(sitePathOrHttps('https://example.test/')).toBe(true)
    expect(sitePathOrHttps('//example.test')).toBe(false)
    expect(sitePathOrHttps('/\\example.test')).toBe(false)
    expect(sitePathOrHttps('http://example.test')).toBe(false)
    expect(sitePathOrHttps('https:/\\example.test')).toBe(false)
  })
})

describe('the server', () => {
  it('won’t start with a sample or short PAYLOAD_SECRET', () => {
    expect(weakSecrets({ PAYLOAD_SECRET: 'change-me' })).toHaveLength(1)
    expect(weakSecrets({ PAYLOAD_SECRET: 'x'.repeat(31) })).toHaveLength(1)
    expect(weakSecrets({})).toHaveLength(1)
    expect(weakSecrets({ PAYLOAD_SECRET: 'x'.repeat(32) })).toEqual([])
  })

  it('sends mail only over TLS', () => {
    expect(smtpTransport({ SMTP_HOST: 'smtp.example.test' })).toMatchObject({
      port: 587,
      secure: false,
      requireTLS: true,
    })
    expect(smtpTransport({ SMTP_HOST: 'smtp.example.test', SMTP_PORT: '465' })).toMatchObject({
      secure: true,
      requireTLS: false,
    })
  })

  it('gives every response COOP and CORP', () => {
    const keys = securityHeaders({ production: true }).map((h) => `${h.key}: ${h.value}`)
    expect(keys).toContain('Cross-Origin-Opener-Policy: same-origin')
    expect(keys).toContain('Cross-Origin-Resource-Policy: same-site')
  })

  it('puts its policy on every page, the 404 page under a file’s prefix too', () => {
    const matches = (url: string) => unstable_doesMiddlewareMatch({ config, url })
    for (const page of [
      '/',
      '/courses',
      '/iconx',
      '/icon.svg.html',
      '/sitemap-old',
      '/favicon.ico',
      '/robots.txt.bak',
      '/api/users/me',
    ])
      expect(matches(page), page).toBe(true)
    for (const file of [
      '/icon.svg',
      '/icon-32.png',
      '/apple-touch-icon.png',
      '/robots.txt',
      '/sitemap.xml',
      '/fonts/a.woff2',
      '/_next/static/a.js',
    ])
      expect(matches(file), file).toBe(false)
  })
})
