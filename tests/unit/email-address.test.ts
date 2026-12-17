import { describe, expect, it } from 'vitest'
import { mailtoHref, plainEmail } from '@/lib/email-address'

// Security audit M3 (17.12.2026): one plain address, and a mailto: link nothing can ride on.

describe('an e-mail address', () => {
  it('is one plain address, stored trimmed and in lower case', () => {
    expect(plainEmail('  Test.User+tag@Example.BG ')).toBe('test.user+tag@example.bg')
    expect(plainEmail("o'brien@example.co.uk")).toBe("o'brien@example.co.uk")
  })

  it.each([
    'a?bcc=x@example.com@example.bg',
    'a?cc=x@example.bg',
    'a#b@example.bg',
    'a%40b@example.bg',
    'a&b@example.bg',
    'a/b@example.bg',
    'a b@example.bg',
    'a@example.bg?bcc=x@example.com',
    '"a"@example.bg',
    'a@b',
    'a@example.123',
    '.a@example.bg',
    'a..b@example.bg',
  ])('refuses %s', (value) => {
    expect(plainEmail(value)).toBeNull()
  })

  it('makes a mailto: link whose address can’t add parameters', () => {
    expect(mailtoHref('test+x@example.bg')).toBe('mailto:test%2Bx@example.bg')
    // An address stored before the check (v0.97.2) can't add a recipient.
    expect(mailtoHref('a?bcc=x@example.com')).toBe('mailto:a%3Fbcc%3Dx@example.com')
  })
})
