// What may be typed into a text field (Trello #29): a character class and a maximum length per
// kind of field. Pure, so the CMS's validators (src/fields/text-limits.ts), the contact wizard's
// server action and their tests share it.

/**
 * Never stored, in any field: control characters (a line break only where the field takes
 * several lines), zero-width characters and the bidi controls of «Trojan Source», which make
 * text display differently from what is stored.
 */
const invisible = /[\u200B-\u200F\u2028\u2029\u202A-\u202E\u2060-\u2064\u2066-\u2069\uFEFF]/u
const control = /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F-\u009F]/u

/**
 * Prose: Cyrillic and Latin letters (with their diacritics: Français, Español), digits, spaces
 * (with the no-break and thin ones of pasted text), ASCII punctuation and Bulgarian typography.
 */
const proseChar =
  /[\p{Script=Cyrillic}\p{Script=Latin}\p{N}\u0300-\u036F \u00A0\u2009\u202F!"#$%&'()*+,\-./:;<=>?@[\\\]^_`{|}~„“”‘’‚«»¡¿‹›–—\u2011…№€§°×÷±•·®©™′″]/u
/** The client's own news use ✔ and ✨: emoji are allowed in a news article's text only. */
const emojiChar = /[\p{Extended_Pictographic}\uFE0F]/u

export type CharClass =
  | 'prose'
  | 'news'
  | 'free'
  | 'slug'
  | 'digits'
  | 'phone'
  | 'identifier'
  | 'url'
  | 'path'
  | 'time'
  | 'email'

const classChar: Partial<Record<CharClass, RegExp>> = {
  slug: /[a-z0-9-]/,
  digits: /[0-9]/,
  phone: /[+0-9 ()\-./]/,
  // Codes and numbers as written: «BG16RFPR001-1.004-1004», «№ 200312088», an IBAN.
  identifier: /[\p{Script=Cyrillic}A-Za-z0-9 .\-/№_]/u,
  time: /[0-9:.]/,
}

export type TextRule = { max: number; chars: CharClass; multiline?: boolean }

/** The kinds of text field, with their limits (the table in docs/cms-schema.md § Text limits). */
export const textKinds = {
  /** A page's or a card's title, a heading. */
  title: { max: 120, chars: 'prose' },
  /** The highlighted phrase of a heading. */
  highlight: { max: 60, chars: 'prose' },
  /** The line above a heading. */
  kicker: { max: 80, chars: 'prose' },
  /** A button, a chip, a tag, a short label. */
  label: { max: 40, chars: 'prose' },
  /** A name: a person, an office, a language, a document. */
  name: { max: 100, chars: 'prose' },
  /** One line of text: a question, a value, a caption, an alt text. */
  line: { max: 200, chars: 'prose' },
  /** A lead or a short description, on several lines. */
  short: { max: 300, chars: 'prose', multiline: true },
  /** A paragraph or two. */
  paragraph: { max: 1000, chars: 'prose', multiline: true },
  /** An address. */
  address: { max: 200, chars: 'prose', multiline: true },
  /** A level, a duration, a schedule: short facts. */
  fact: { max: 60, chars: 'prose' },
  /** A course's title: two lines on its card (v0.89.0). */
  courseTitle: { max: 60, chars: 'prose' },
  slug: { max: 120, chars: 'slug' },
  anchor: { max: 60, chars: 'slug' },
  digits: { max: 20, chars: 'digits' },
  identifier: { max: 40, chars: 'identifier' },
  phone: { max: 30, chars: 'phone' },
  email: { max: 254, chars: 'email' },
  url: { max: 500, chars: 'url' },
  /** An old site's address, as imported (some are long). */
  legacyUrl: { max: 1000, chars: 'url' },
  /** A path on this site (redirects). */
  path: { max: 1000, chars: 'path' },
  time: { max: 5, chars: 'time' },
  /** What a visitor typed in the contact wizard: any script (Arabic, Chinese …). */
  visitorLine: { max: 200, chars: 'free' },
  visitorName: { max: 120, chars: 'free' },
  visitorText: { max: 5000, chars: 'free', multiline: true },
  /** The team's own notes. */
  notes: { max: 5000, chars: 'free', multiline: true },
  /** A file's name as uploaded. */
  fileName: { max: 200, chars: 'free' },
  /** Rich text: the length of all its text together. */
  article: { max: 30000, chars: 'news', multiline: true },
  richText: { max: 20000, chars: 'prose', multiline: true },
  answer: { max: 2000, chars: 'prose', multiline: true },
} as const satisfies Record<string, TextRule>

export type TextKind = keyof typeof textKinds

const codePoint = (char: string) =>
  `U+${char.codePointAt(0)!.toString(16).toUpperCase().padStart(4, '0')}`

/** How the error names a character: itself, or its code when it can't be seen. */
function shown(char: string): string {
  if (invisible.test(char) || control.test(char) || /\s/u.test(char)) {
    return char === '\n' ? 'нов ред' : char === '\t' ? 'табулация' : codePoint(char)
  }
  return `„${char}“`
}

function allowed(char: string, rule: TextRule): boolean {
  if (char === '\n' || char === '\r') return Boolean(rule.multiline)
  if (invisible.test(char) || control.test(char)) return false
  switch (rule.chars) {
    case 'free':
      return true
    case 'url':
    case 'path':
    case 'email':
      return !/\s/u.test(char)
    case 'prose':
      return proseChar.test(char)
    case 'news':
      return proseChar.test(char) || emojiChar.test(char)
    default:
      return classChar[rule.chars]!.test(char)
  }
}

/** The first character a rule doesn't allow, or undefined. */
export function badChar(value: string, rule: TextRule): string | undefined {
  for (const char of value) if (!allowed(char, rule)) return char
  return undefined
}

/** True, or the error in Bulgarian. An empty value passes: `required` is the field's own check. */
export function checkText(value: unknown, rule: TextRule): true | string {
  if (typeof value !== 'string' || value === '') return true
  const length = [...value].length
  if (length > rule.max) return `До ${rule.max} знака (сега ${length}).`
  const bad = badChar(value, rule)
  if (bad) return `Знакът ${shown(bad)} не е позволен тук.`
  if (rule.chars === 'url' && !/^(https?:\/\/[^/]|\/|#|mailto:|tel:)/.test(value))
    return 'Адрес, който започва с https://, или път на сайта, който започва с /.'
  if (rule.chars === 'path' && !value.startsWith('/')) return 'Път, който започва с /.'
  return true
}

/**
 * What a visitor typed, made safe to store: the characters no field takes are dropped (rather
 * than refusing the inquiry), the rest trimmed and cut to the length.
 */
export function cleanVisitorText(value: string | undefined, rule: TextRule): string {
  if (!value) return ''
  const kept = [...value.replace(/\r\n?/g, '\n')]
    .map((char) => ((char === '\n' || char === '\t') && !rule.multiline ? ' ' : char))
    .filter((char) => char === '\n' || (!invisible.test(char) && !control.test(char)))
    .join('')
    .trim()
  return [...kept].slice(0, rule.max).join('')
}
