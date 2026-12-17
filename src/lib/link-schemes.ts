// Where a link written in the admin may go (security audit, Lows, 17.12.2026): a web page, an
// e-mail, a phone number, a page of the site or a place on the page. Not `javascript:`, `data:`
// or a scheme that starts a program, and not `//host` or `/\host`, which browsers read as
// another site. React and the page's CSP already stop `javascript:`; this keeps every other one
// out of the editor, and out of a page for what was stored before.

/** Spaces and control characters, which browsers drop from an address before reading it. */
const plain = (href: string) => href.replace(/[\u0000- \u007f]/g, '')

export function safeHref(href: string | null | undefined): boolean {
  const link = plain(href ?? '')
  if (link === '') return false
  if (link.startsWith('/')) return !/^\/[/\\]/.test(link)
  if (link.startsWith('#') || link.startsWith('?')) return true
  const scheme = /^([a-z][a-z0-9+.-]*):/i.exec(link)?.[1]?.toLowerCase()
  return scheme !== undefined && ['http', 'https', 'mailto', 'tel'].includes(scheme)
}

/** The editor's message for an address it won't take. */
export const hrefError = 'Адрес, започващ с https://, mailto:, tel:, / или #.'

/** A redirect's target: a path of this site, never one a browser reads as another site. */
export const sitePathOrHttps = (value: string) =>
  /^\/(?![/\\])/.test(plain(value)) || /^https:\/\/[^/\\]/.test(plain(value))
