'use client'

import { usePathname } from 'next/navigation'
import { useEffect, useRef } from 'react'
import { consentChangeEvent, readConsent } from '@/lib/consent'
import { type MarketingConfig, setMarketingConfig } from '@/lib/marketing'

// Google Ads and the Meta pixels (src/lib/marketing.ts), loaded only once marketing is granted,
// now or later from the banner or the settings. Withdrawn, Meta is told to stop (`consent
// revoke`) and Google's Consent Mode update (CookieConsent) stops the Ads tag; nothing more is
// sent. Meta's PageView goes on every page, client navigation included; Google Ads counts only
// the lead conversion.

type Tag = ((...args: unknown[]) => void) & {
  queue?: unknown[][]
  loaded?: boolean
  version?: string
  push?: Tag
  /** Set by fbevents.js once it has loaded: from then on calls go straight to it. */
  callMethod?: (...args: unknown[]) => void
}
type Page = Window & { gtag?: Tag; fbq?: Tag; _fbq?: Tag }

function loadScript(id: string, src: string) {
  if (document.getElementById(id)) return
  const script = document.createElement('script')
  script.id = id
  script.async = true
  script.src = src
  document.head.append(script)
}

/** Meta's queue until fbevents.js loads, as its own base code makes it. */
function metaQueue(page: Page): Tag {
  if (page.fbq) return page.fbq
  const fbq: Tag = (...args: unknown[]) => {
    if (fbq.callMethod) fbq.callMethod(...args)
    else fbq.queue!.push(args)
  }
  fbq.push = fbq
  fbq.loaded = true
  fbq.version = '2.0'
  fbq.queue = []
  page.fbq = fbq
  page._fbq = fbq
  return fbq
}

export function MarketingTags({ config }: { config: MarketingConfig }) {
  const started = useRef(false)
  const pathname = usePathname()

  useEffect(() => {
    setMarketingConfig(config)
    const page = window as Page
    const apply = () => {
      const granted = Boolean(readConsent()?.marketing)
      if (!granted) {
        if (started.current) page.fbq?.('consent', 'revoke')
        return
      }
      if (config.adsId) {
        // gtag.js starts from a `js` command, which GoogleAnalytics sends only when GA4 is set.
        const queued = (page as Page & { dataLayer?: ArrayLike<unknown>[] }).dataLayer ?? []
        if (!Array.from(queued).some((entry) => entry?.[0] === 'js')) page.gtag?.('js', new Date())
        page.gtag?.('config', config.adsId)
        loadScript(
          'gads',
          `https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(config.adsId)}`,
        )
      }
      if (config.metaPixelIds.length > 0) {
        const fbq = metaQueue(page)
        fbq('consent', 'grant')
        if (!started.current) {
          for (const id of config.metaPixelIds) fbq('init', id)
          fbq('track', 'PageView')
          loadScript('meta-pixel', 'https://connect.facebook.net/en_US/fbevents.js')
        }
      }
      started.current = true
    }
    apply()
    window.addEventListener(consentChangeEvent, apply)
    return () => window.removeEventListener(consentChangeEvent, apply)
  }, [config])

  // A page reached by client navigation: Meta's PageView (the first one goes with `init`).
  const lastPath = useRef(pathname)
  useEffect(() => {
    if (lastPath.current === pathname) return
    lastPath.current = pathname
    if (started.current && readConsent()?.marketing && config.metaPixelIds.length > 0)
      (window as Page).fbq?.('track', 'PageView')
  }, [pathname, config])

  return null
}
