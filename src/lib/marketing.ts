import { readConsent } from './consent'

// Marketing tags (docs/measurement.md § 1, v0.104.0): the client's Google Ads conversion and Meta
// pixels, as the old site ran them (GTM-NQB5W3KX, read 23.12.2026), now only with marketing
// consent. The tags need only their IDs, so the running campaigns keep their conversions from
// launch day while the client recovers access to the accounts. Read from the environment when a
// page is served, so an ID can change without a new build. No personal data goes to either: no
// names, e-mails, phone numbers or message text, and no advanced matching.

export type MarketingConfig = {
  /** Google Ads: `AW-<conversion id>`. */
  adsId?: string
  /** The conversion label for a sent inquiry (the old site's «Потвърди» conversion). */
  adsLeadLabel?: string
  /** Meta pixel IDs; the old site ran two. */
  metaPixelIds: string[]
}

type Env = Record<string, string | undefined>

/** The marketing tags set in the environment; malformed or placeholder values are left out. */
export function marketingConfigOf(env: Env): MarketingConfig {
  const adsId = /^AW-\d{6,}$/.test(env.GOOGLE_ADS_ID ?? '') ? env.GOOGLE_ADS_ID : undefined
  const adsLeadLabel =
    adsId && /^[\w-]{6,}$/.test(env.GOOGLE_ADS_LEAD_LABEL ?? '')
      ? env.GOOGLE_ADS_LEAD_LABEL
      : undefined
  const metaPixelIds = (env.META_PIXEL_IDS ?? '')
    .split(',')
    .map((id) => id.trim())
    .filter((id) => /^\d{10,20}$/.test(id))
  return { adsId, adsLeadLabel, metaPixelIds: [...new Set(metaPixelIds)] }
}

/** Whether any marketing tag is set (the CSP allows their hosts only then). */
export function hasMarketing(config: MarketingConfig): boolean {
  return Boolean(config.adsId) || config.metaPixelIds.length > 0
}

/** The Search Console token for the `google-site-verification` meta tag, if set. */
export function siteVerificationOf(value: string | undefined): string | undefined {
  return value && /^[\w-]{20,100}$/.test(value) ? value : undefined
}

type Tag = (...args: unknown[]) => void
type Page = { gtag?: Tag; fbq?: Tag }

let active: MarketingConfig = { metaPixelIds: [] }

/** Set by MarketingTags once it has the served page's config. */
export function setMarketingConfig(config: MarketingConfig): void {
  active = config
}

/**
 * A sent inquiry: Google Ads' lead conversion and Meta's `Lead`, only with marketing consent and
 * only for the tags that are set. Called with `wizard_submit` (src/lib/analytics.ts).
 */
export function sendLead(): void {
  if (typeof window === 'undefined' || !readConsent()?.marketing) return
  const page = window as unknown as Page
  if (active.adsId && active.adsLeadLabel)
    page.gtag?.('event', 'conversion', { send_to: `${active.adsId}/${active.adsLeadLabel}` })
  if (active.metaPixelIds.length > 0) page.fbq?.('track', 'Lead')
}
