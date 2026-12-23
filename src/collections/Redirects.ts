import type { CollectionConfig, TextFieldSingleValidation } from 'payload'
import { isAdmin, isStaff } from '@/access'
import { sitePathOrHttps } from '@/lib/link-schemes'
import {
  fromTransliterated,
  isFixedPage,
  itemPageOf,
  normalizePath,
  staticRedirects,
} from '@/lib/redirects'

/**
 * An old address the proxy will act on: not a fixed page, nor the page of a course, profession or
 * article that is shown.
 */
const validateSource: TextFieldSingleValidation = async (value, { req }) => {
  if (!value?.startsWith('/')) return 'Започва с /.'
  if (staticRedirects[value]) return 'Този адрес вече се пренасочва автоматично.'
  // The proxy serves a fixed page before it looks at redirects: this one would never apply.
  if (isFixedPage(value)) return 'Това е страница на сайта: не може да се пренасочва.'
  // A course's, profession's or article's address takes a redirect once nothing is shown there
  // (a merged profession, a changed slug); the redirect then comes before the page.
  const item = itemPageOf(value)
  if (!item) return true
  const { totalDocs } = await req.payload.count({
    collection: item.collection,
    where: {
      and: [
        { slug: { equals: item.slug } },
        { _status: { equals: 'published' } },
        ...(item.collection === 'news' ? [] : [{ availability: { not_equals: 'hidden' } }]),
      ],
    },
    locale: 'bg',
    overrideAccess: true,
    req,
  })
  return (
    totalDocs === 0 || 'Тази страница е на сайта: пренасочете адреса, когато вече не се показва.'
  )
}

/** A path or an https address, and never an address that redirects again. */
const validateTarget: TextFieldSingleValidation = async (value, { req }) => {
  // Not «//host» or «/\\host», which a browser reads as another site (security audit, Lows).
  if (!value || !sitePathOrHttps(value)) return 'Път, започващ с /, или https:// адрес.'
  if (!value.startsWith('/')) return true
  const path = normalizePath(value.split(/[?#]/)[0])
  if (staticRedirects[path] || fromTransliterated(path)) {
    return 'Този адрес също се пренасочва: посочете крайния.'
  }
  const { totalDocs } = await req.payload.count({
    collection: 'redirects',
    where: { from: { equals: path } },
    req,
  })
  return totalDocs === 0 || 'Този адрес също се пренасочва: посочете крайния.'
}

// Redirects (docs/cms-schema.md § 3, docs/content-import.md § 5): old addresses that the fixed
// map in src/lib/redirects.ts doesn't cover, each to its new page with a 301. The import fills it
// (one per news article, PR 21); the admin can add more. Looked up by the proxy (src/proxy.ts)
// without regard to case or a trailing slash. A target is never another redirect: one hop.
export const Redirects: CollectionConfig = {
  slug: 'redirects',
  labels: { singular: 'Пренасочване', plural: 'Пренасочвания' },
  admin: {
    hideAPIURL: true,
    useAsTitle: 'from',
    defaultColumns: ['from', 'to', 'source'],
  },
  access: { read: isStaff, create: isAdmin, update: isAdmin, delete: isAdmin },
  hooks: {
    beforeValidate: [
      ({ data }) => {
        if (typeof data?.from === 'string') {
          // A pasted full address keeps only its path.
          data.from = normalizePath(data.from.replace(/^https?:\/\/[^/]+/i, ''))
        }
        return data
      },
    ],
  },
  fields: [
    {
      name: 'from',
      type: 'text',
      label: 'Стар адрес',
      required: true,
      unique: true,
      admin: { description: 'Пътят от стария сайт, например /News/123/zaglavie.' },
      validate: validateSource,
    },
    {
      name: 'to',
      type: 'text',
      label: 'Нов адрес',
      required: true,
      admin: { description: 'Път в новия сайт (/news/…) или пълен адрес.' },
      validate: validateTarget,
    },
    {
      name: 'source',
      type: 'select',
      label: 'Източник',
      defaultValue: 'manual',
      options: [
        { value: 'import', label: 'Импорт' },
        { value: 'manual', label: 'Ръчно' },
      ],
      admin: { position: 'sidebar' },
    },
  ],
}
