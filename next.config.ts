import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { withPayload } from '@payloadcms/next/withPayload'
import type { NextConfig } from 'next'
import createNextIntlPlugin from 'next-intl/plugin'
import { securityHeaders } from './src/lib/security-headers'

const dirname = path.dirname(fileURLToPath(import.meta.url))
const withNextIntl = createNextIntlPlugin('./src/i18n/request.ts')

const nextConfig: NextConfig = {
  output: 'standalone',
  // Keep the canonical and description in the initial head for every reader. Streaming metadata
  // can leave them in the body until hydration, which made the same URL fail intermittent crawls.
  htmlLimitedBots: /.*/,
  // The proxy handles trailing slashes, so an old address with one is still a single redirect
  // (src/proxy.ts).
  skipTrailingSlashRedirect: true,
  poweredByHeader: false,
  // Project rules live in CLAUDE.md; don't let `next dev` write AGENTS.md.
  agentRules: false,
  images: {
    // Responsive widths in AVIF and WebP come from Next's optimizer, cached behind the CDN.
    formats: ['image/avif', 'image/webp'],
    // 75 for everything; 100 for the homepage hero's photo and the homepage's About polaroid; 90
    // for the About hero's team photo (TornWindow; the user's pick, 09.12.2026). Next encodes AVIF
    // at 50/80 of the number asked for (75 → 47, 90 → 56, 100 → 63), and 47 smears faces and hair.
    // (An earlier note here said «20 below»: that was an older Next.)
    qualities: [75, 90, 100],
    localPatterns: [{ pathname: '/api/media/file/**' }, { pathname: '/api/media-tints/file/**' }],
    // The encoded files stay in a volume across deploys (Dockerfile), so they're bounded: the
    // least recently used go first past 500 MB. Next's default is half the free disk, and the
    // server shares its disk with the database.
    maximumDiskCacheSize: 500_000_000,
  },
  turbopack: { root: dirname },
  // The same security headers on every response; the per-page Content-Security-Policy comes from
  // src/proxy.ts (src/lib/security-headers.ts).
  async headers() {
    return [
      {
        source: '/:path*',
        headers: securityHeaders({ production: process.env.NODE_ENV === 'production' }),
      },
    ]
  },
  experimental: {
    // Server actions carry forms, not files: the wizard's documents go to /api/inquiry, read as
    // they arrive (security audit H1; 205 MB until v0.97.14). The admin's server functions send
    // a document's form state, which a long article takes past Next's 1 MB.
    serverActions: { bodySizeLimit: '5mb' },
    // The proxy keeps a copy of a request's body for the route behind it, 10 MB unless told: a
    // larger upload would arrive cut short. The admin's one file of 20 MB and its form, through
    // /api (src/lib/upload-guard.ts `apiBudget`); the wizard's form doesn't pass the proxy.
    proxyClientMaxBodySize: '21mb',
  },
}

export default withPayload(withNextIntl(nextConfig), { devBundleServerPackages: false })
