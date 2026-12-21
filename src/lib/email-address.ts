// One e-mail address as people type it, for the contact wizard and «Уведоми ме» alike (security
// audit M3, 17.12.2026). Safe in the browser: no server imports.

export const maxEmailLength = 254
const maxLocalLength = 64

// A local part of letters, digits and the usual punctuation, an @, and a domain of labels with at
// least one dot. No spaces, quotes, brackets, commas or control characters, so no second address,
// no display name and no header can ride in; and none of «? # % & /», which would change a
// mailto: link (`a?bcc=…@site.bg` adds a recipient).
const plainPattern =
  /^[a-z0-9.!$'*+=^_`{|}~-]+@[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?)+$/

/** The address as stored (trimmed, lower case), or null when it isn't one plain address. */
export function plainEmail(value: string): string | null {
  const email = value.trim().toLowerCase()
  if (email.length === 0 || email.length > maxEmailLength) return null
  if (!plainPattern.test(email)) return null
  const [local, domain] = email.split('@')
  if (local.length > maxLocalLength || local.startsWith('.') || local.endsWith('.')) return null
  if (local.includes('..') || !/[a-z]/.test(domain.split('.').at(-1) ?? '')) return null
  return email
}

/** A mailto: link to one address, encoded so nothing in it reads as the link's own parameters. */
export const mailtoHref = (address: string) =>
  `mailto:${encodeURIComponent(address).replace(/%40/g, '@')}`
