import { describe, expect, it } from 'vitest'
import { fromElsewhere, secureCookies } from '@/lib/origins'

// Security audit M2 (17.12.2026).
describe('an API request from elsewhere', () => {
  const request = (headers: Record<string, string>) =>
    fromElsewhere(new Headers({ host: 'staging-cms.euro-alliance.net', ...headers }))

  it('is one whose page has another origin, or that the browser calls cross-site', () => {
    expect(request({ origin: 'https://staging-cms.euro-alliance.net' })).toBe(false)
    expect(request({ origin: 'https://crm.euro-alliance.net' })).toBe(true)
    expect(request({ origin: 'https://staging.euro-alliance.net' })).toBe(true)
    expect(request({ origin: 'null' })).toBe(true)
    expect(request({ 'sec-fetch-site': 'cross-site' })).toBe(true)
  })

  it('isn’t a navigation, a page’s own request, or a client that isn’t a browser', () => {
    expect(request({ 'sec-fetch-site': 'same-origin' })).toBe(false)
    expect(request({ 'sec-fetch-site': 'same-site' })).toBe(false)
    expect(request({ 'sec-fetch-site': 'none' })).toBe(false)
    expect(request({})).toBe(false)
  })
})

describe('the session cookie', () => {
  it('is HTTPS-only where the site is on HTTPS', () => {
    expect(secureCookies({ NEXT_PUBLIC_SITE_URL: 'https://staging.euro-alliance.net' })).toBe(true)
    expect(secureCookies({ NEXT_PUBLIC_SITE_URL: 'http://localhost:3200' })).toBe(false)
  })
})
