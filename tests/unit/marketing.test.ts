import { afterEach, describe, expect, it, vi } from 'vitest'
import { track } from '@/lib/analytics'
import { consentCookie, makeConsent, serializeConsent } from '@/lib/consent'
import {
  hasMarketing,
  marketingConfigOf,
  sendLead,
  setMarketingConfig,
  siteVerificationOf,
} from '@/lib/marketing'
import { contentSecurityPolicy } from '@/lib/security-headers'

// Fake IDs only.
const ads = 'AW-1234567890'
const label = 'TestLabel_1'
const pixel = '111111111111111'

describe('the marketing tags’ config', () => {
  it('takes the IDs that look right and drops the rest', () => {
    expect(
      marketingConfigOf({
        GOOGLE_ADS_ID: ads,
        GOOGLE_ADS_LEAD_LABEL: label,
        META_PIXEL_IDS: ` ${pixel}, 222222222222222 ,${pixel},not-a-pixel`,
      }),
    ).toEqual({ adsId: ads, adsLeadLabel: label, metaPixelIds: [pixel, '222222222222222'] })
    expect(marketingConfigOf({ GOOGLE_ADS_ID: 'G-ABC123', GOOGLE_ADS_LEAD_LABEL: label })).toEqual({
      adsId: undefined,
      adsLeadLabel: undefined,
      metaPixelIds: [],
    })
  })

  it('is on only when a tag is set', () => {
    expect(hasMarketing(marketingConfigOf({}))).toBe(false)
    expect(hasMarketing(marketingConfigOf({ META_PIXEL_IDS: pixel }))).toBe(true)
    expect(hasMarketing(marketingConfigOf({ GOOGLE_ADS_ID: ads }))).toBe(true)
  })

  it('takes a Search Console token and nothing else', () => {
    expect(siteVerificationOf('jYfsynOWGhg0zi0cvvPjSFvIW0Ai9Qwc9TPqW6cF58k')).toBeDefined()
    expect(siteVerificationOf('<script>')).toBeUndefined()
    expect(siteVerificationOf(undefined)).toBeUndefined()
  })
})

describe('a sent inquiry as a lead', () => {
  const gtag = vi.fn()
  const fbq = vi.fn()
  const browser = (consent: { statistics: boolean; marketing: boolean } | null) => {
    const value = consent ? serializeConsent(makeConsent({ functional: false, ...consent })) : ''
    vi.stubGlobal('window', { gtag, fbq })
    vi.stubGlobal('document', { cookie: consent ? `${consentCookie}=${value}` : '' })
  }
  afterEach(() => {
    vi.unstubAllGlobals()
    gtag.mockReset()
    fbq.mockReset()
  })
  setMarketingConfig(
    marketingConfigOf({ GOOGLE_ADS_ID: ads, GOOGLE_ADS_LEAD_LABEL: label, META_PIXEL_IDS: pixel }),
  )

  it('goes to Google Ads and Meta only with marketing consent', () => {
    browser({ statistics: false, marketing: true })
    sendLead()
    expect(gtag).toHaveBeenCalledWith('event', 'conversion', { send_to: `${ads}/${label}` })
    expect(fbq).toHaveBeenCalledWith('track', 'Lead')
  })

  it('sends nothing without it, statistics or not', () => {
    for (const consent of [null, { statistics: true, marketing: false }]) {
      browser(consent)
      sendLead()
      expect(fbq).not.toHaveBeenCalled()
      expect(gtag).not.toHaveBeenCalledWith('event', 'conversion', expect.anything())
    }
  })

  it('comes from the wizard’s own event, without its params', () => {
    browser({ statistics: false, marketing: true })
    track('wizard_submit', { topic: 'translation', office: 'sofia', has_upload: true })
    // No statistics consent: GA4 gets nothing, the ads tags only the bare lead.
    expect(gtag).toHaveBeenCalledTimes(1)
    expect(fbq).toHaveBeenCalledWith('track', 'Lead')
    track('tel_click', { office: 'courses', placement: 'header' })
    expect(fbq).toHaveBeenCalledTimes(1)
  })
})

describe('the CSP with marketing tags', () => {
  const directive = (policy: string, name: string) =>
    policy.split('; ').find((part) => part.startsWith(`${name} `)) ?? ''

  it('names Google Ads and Meta only when a tag is set', () => {
    const without = contentSecurityPolicy({ nonce: 'abc' })
    expect(without).not.toMatch(/facebook|doubleclick|googleadservices/)
    expect(without).not.toContain('frame-src')
    const policy = contentSecurityPolicy({ nonce: 'abc', marketing: true })
    expect(directive(policy, 'connect-src')).toContain('https://www.facebook.com')
    expect(directive(policy, 'img-src')).toContain('https://googleads.g.doubleclick.net')
    expect(directive(policy, 'frame-src')).toBe(
      "frame-src 'self' https://td.doubleclick.net https://www.googletagmanager.com",
    )
  })

  it('lists a host once when both kinds are set', () => {
    const scripts = directive(
      contentSecurityPolicy({ nonce: 'abc', analytics: true, marketing: true }),
      'script-src',
    )
    expect(
      scripts.split(' ').filter((part) => part === 'https://www.googletagmanager.com'),
    ).toHaveLength(1)
  })
})
