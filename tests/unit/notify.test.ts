import { describe, expect, it } from 'vitest'
import { csvCell, echo, normalEmail, parseNotifyForm, parseTarget } from '@/lib/notify'

// «Уведоми ме»'s one schema (Trello #55, the security review's points 1, 2, 4, 6 and 7): what the
// public form may send, with hostile input. Addresses here are obviously fake.

const form = (fields: Record<string, string | string[] | File>) => {
  const data = new FormData()
  for (const [name, value] of Object.entries(fields)) {
    for (const one of Array.isArray(value) ? value : [value]) data.append(name, one)
  }
  return data
}
const good = { email: 'test@example.com', consent: 'on', target: 'program:5', website: '' }

describe('an e-mail address', () => {
  it('is stored trimmed and in lower case', () => {
    expect(normalEmail('  Test.User+tag@Example.COM ')).toBe('test.user+tag@example.com')
    expect(normalEmail("o'brien@example.co.uk")).toBe("o'brien@example.co.uk")
  })

  it.each([
    '<script>alert(1)</script>@x.bg',
    '"><img src=x onerror=alert(1)>',
    "' OR 1=1--",
    'test@example.com\r\nBcc: other@example.com',
    'test@example.com%0d%0aBcc:other@example.com',
    'test@example.com, other@example.com',
    'Test <test@example.com>',
    'test@example.com other@example.com',
    'test@example',
    'test@@example.com',
    '.test@example.com',
    'te..st@example.com',
    'test@-example.com',
    'test@example.123',
    'test\u0000@example.com',
    'тест@example.com',
    '',
    `${'a'.repeat(10_000)}@example.com`,
    `${'a'.repeat(65)}@example.com`,
  ])('refuses %j', (value) => {
    expect(normalEmail(value)).toBeNull()
  })

  it('is at most 254 characters long', () => {
    // 190 characters of domain: a local part of 63 makes 254, of 64 makes 255.
    const domain = `${'d'.repeat(62)}.${'e'.repeat(62)}.${'f'.repeat(60)}.com`
    expect(normalEmail(`${'a'.repeat(63)}@${domain}`)).toHaveLength(254)
    expect(normalEmail(`${'a'.repeat(64)}@${domain}`)).toBeNull()
  })
})

describe('the target', () => {
  it('is a course’s slug or a programme’s id, nothing else', () => {
    expect(parseTarget('course:angliyski-a2-b1')).toEqual({
      kind: 'course',
      slug: 'angliyski-a2-b1',
    })
    expect(parseTarget('program:12')).toEqual({ kind: 'program', id: 12 })
    for (const value of [
      '',
      'course:',
      'course:Английски',
      'course:../../etc/passwd',
      'course:a b',
      "course:x' OR '1'='1",
      'program:0',
      'program:-1',
      'program:1e3',
      'program:1 OR 1=1',
      'program:12345678901',
      'profession:3',
      'https://example.com/',
      '//example.com',
    ]) {
      expect(parseTarget(value), value).toBeNull()
    }
  })
})

describe('the form’s body', () => {
  it('passes with the form’s own fields', () => {
    const parsed = parseNotifyForm(
      form({ ...good, startedAt: '1000', email: ' Test@Example.com ' }),
    )
    expect(parsed).toEqual({
      ok: true,
      input: {
        email: 'test@example.com',
        target: { kind: 'program', id: 5 },
        website: '',
        startedAt: 1000,
      },
    })
  })

  it('lets the framework’s own hidden fields through', () => {
    expect(parseNotifyForm(form({ ...good, $ACTION_KEY: 'k', $ACTION_REF_1: '' })).ok).toBe(true)
  })

  it('sends an invalid address and a missing consent back to their fields', () => {
    expect(parseNotifyForm(form({ ...good, email: 'maria@example', consent: 'on' }))).toEqual({
      ok: false,
      reason: 'fields',
      errors: { email: 'email' },
      email: 'maria@example',
    })
    const unticked = { email: good.email, target: good.target, website: good.website }
    expect(parseNotifyForm(form(unticked))).toEqual({
      ok: false,
      reason: 'fields',
      errors: { consent: 'consent' },
      email: 'test@example.com',
    })
  })

  it.each([
    ['an unknown field', { ...good, redirect: '/admin' }],
    ['an operator in a field’s name', { ...good, 'email[$ne]': '' }],
    ['a like operator', { 'email[like]': '%', consent: 'on', target: 'program:5' }],
    ['a nested where', { ...good, 'where[email][exists]': 'true' }],
    ['a return address', { ...good, returnTo: 'https://example.com' }],
    ['a field sent twice', { ...good, email: ['test@example.com', 'other@example.com'] }],
    ['a target sent twice', { ...good, target: ['program:5', 'program:6'] }],
    ['a file for a field', { ...good, email: new File(['x'], 'x.txt') }],
    ['no target', { email: 'test@example.com', consent: 'on' }],
    ['a target that is a URL', { ...good, target: 'https://example.com' }],
    ['a consent that isn’t the tick', { ...good, consent: 'true' }],
    ['a 10 000-character value', { ...good, email: 'a'.repeat(10_000) }],
  ])('refuses %s as malformed', (_, fields) => {
    expect(parseNotifyForm(form(fields as Record<string, string>))).toEqual({
      ok: false,
      reason: 'malformed',
    })
  })
})

describe('text shown back and exported', () => {
  it('echoes what was typed without control characters, cut to an address’s length', () => {
    expect(echo('maria\u0000@exam‮ple')).toBe('maria@example')
    expect(echo('a'.repeat(1000))).toHaveLength(254)
    // Markup stays text: the page renders it as a text node.
    expect(echo('"><img src=x onerror=alert(1)>')).toBe('"><img src=x onerror=alert(1)>')
  })

  it('keeps a spreadsheet from running a cell as a formula', () => {
    expect(csvCell('=cmd|calc@example.com')).toBe('"\'=cmd|calc@example.com"')
    expect(csvCell('+1@example.com')).toBe('"\'+1@example.com"')
    expect(csvCell('-1@example.com')).toBe('"\'-1@example.com"')
    expect(csvCell('@sum@example.com')).toBe('"\'@sum@example.com"')
    expect(csvCell('test@example.com')).toBe('"test@example.com"')
    expect(csvCell('a"b')).toBe('"a""b"')
  })
})
