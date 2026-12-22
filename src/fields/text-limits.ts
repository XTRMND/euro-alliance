import type { Block, CollectionConfig, Field, GlobalConfig, Validate } from 'payload'
import { email, richText, text, textarea } from 'payload/shared'
import { richTextNodes, type TextField } from '@/lib/text-fields'
import { checkText, type TextKind, textKinds } from '@/lib/text-rules'

// Every text field of every form has a maximum length and a character class (Trello #29): one
// pass over the config, as the lists' Bulgarian words (src/fields/row-labels.ts). A field's kind
// comes from its path in `byPath`, else from its name in `byName`; tests/unit/text-limits.test.ts
// fails when a field has neither, so a new field can't skip it. Payload's own check (required,
// `maxLength` with its Bulgarian message) still runs, and so does a field's own `validate`.

/** By the field's name and type, wherever it is. */
const byName: Record<string, Partial<Record<TextField['type'], TextKind>>> = {
  title: { text: 'title' },
  heading: { text: 'title' },
  shortTitle: { text: 'label' },
  originalTitle: { text: 'title' },
  highlight: { text: 'highlight' },
  kicker: { text: 'kicker' },
  label: { text: 'label' },
  buttonLabel: { text: 'label' },
  linkLabel: { text: 'label' },
  tocLabel: { text: 'label' },
  countLabel: { text: 'label' },
  cardTag: { text: 'label' },
  chip: { text: 'label' },
  count: { text: 'label' },
  figure: { text: 'label' },
  figureLabel: { text: 'label' },
  phrase: { text: 'label' },
  translation: { text: 'label' },
  answer: { text: 'line', richText: 'answer' },
  lead: { textarea: 'short' },
  description: { textarea: 'short', text: 'line', richText: 'richText' },
  excerpt: { textarea: 'short' },
  quote: { textarea: 'short' },
  closing: { textarea: 'paragraph' },
  disclaimer: { textarea: 'paragraph' },
  statement: { textarea: 'paragraph' },
  courseText: { textarea: 'paragraph' },
  priceNote: { text: 'line' },
  text: { text: 'line', textarea: 'paragraph' },
  note: { text: 'line', textarea: 'paragraph' },
  footerNote: { textarea: 'short' },
  duration: { textarea: 'short', text: 'fact' },
  question: { text: 'line' },
  value: { text: 'line' },
  caption: { text: 'line', textarea: 'short' },
  alt: { text: 'line' },
  credit: { text: 'name' },
  goal: { text: 'line' },
  included: { text: 'line' },
  document: { text: 'line' },
  duplicate: { text: 'line' },
  program: { text: 'line' },
  prep: { text: 'line' },
  name: { text: 'name' },
  directionName: { text: 'name' },
  legalName: { text: 'name' },
  department: { text: 'name' },
  issuer: { text: 'name' },
  role: { text: 'name' },
  subject: { text: 'name' },
  place: { text: 'line' },
  resultsPlace: { text: 'line' },
  kind: { text: 'name' },
  standard: { text: 'label' },
  when: { text: 'label' },
  street: { text: 'address' },
  address: { text: 'address', textarea: 'address' },
  level: { text: 'fact' },
  levelName: { text: 'fact' },
  entryLevel: { text: 'fact' },
  audienceNote: { text: 'fact' },
  days: { text: 'fact' },
  hours: { text: 'fact' },
  before: { text: 'label' },
  after: { text: 'label' },
  foundedIn: { text: 'label' },
  slug: { text: 'slug' },
  anchor: { text: 'anchor' },
  code: { text: 'identifier' },
  directionCode: { text: 'digits' },
  companyId: { text: 'digits' },
  year: { text: 'digits' },
  legacyId: { text: 'digits' },
  iban: { text: 'identifier' },
  bic: { text: 'identifier' },
  number: { text: 'phone' },
  phone: { text: 'phone' },
  email: { email: 'email' },
  routedTo: { email: 'email' },
  url: { text: 'url' },
  facebook: { text: 'url' },
  results: { text: 'url' },
  // A level test's Google Form (Trello #81); src/lib/level-test.ts checks the host too.
  formUrl: { text: 'url' },
  legacyUrl: { text: 'legacyUrl' },
  opens: { text: 'time' },
  closes: { text: 'time' },
  body: { richText: 'richText' },
  longText: { richText: 'richText' },
  formNumber: { text: 'identifier' },
  routes: { richText: 'richText' },
}

/** By `<collection or global>:<path>`, where the name alone would say the wrong thing. */
export const byPath: Record<string, TextKind> = {
  'news:body': 'article',
  'redirects:from': 'path',
  'redirects:to': 'path',
  // What visitors typed in the contact wizard, any script (src/lib/inquiry-submit.ts).
  'inquiries:name': 'visitorName',
  'inquiries:message': 'visitorText',
  'inquiries:answers.question': 'visitorLine',
  'inquiries:answers.answer': 'visitorText',
  'inquiries:sourcePage': 'path',
  'inquiries:notes': 'notes',
  'inquiry-files:originalName': 'fileName',
  'files:title': 'title',
  // The old site's full titles of the programmes for teachers run to 180 characters (Trello #52).
  'teacher-programmes:title': 'line',
  // Built from the start date, the days and the name after validation (Groups' `setTitle`).
  'groups:title': 'line',
  // A timetable's hours, «18:00» (v0.91.0).
  'groups:schedule.from': 'time',
  'groups:schedule.to': 'time',
  // A funded project's official title: «Подкрепа за малки предприятия с оборот над 500 000 лв.
  // за преодоляване на икономическите последствия от пандемията COVID-19» is 123 characters.
  'funded-projects:title': 'line',
  'users:name': 'name',
  // A figure's caption under «За нас › В цифри»: «Над 40 000 преведени страници от документи» is
  // 42 characters, over a label's 40 (the user, 11.12.2026: raise the limit).
  'about:figures.items.label': 'fact',
  // A course card's lines (v0.89.0, src/lib/course-rules.ts).
  'courses:title': 'courseTitle',
}

/** The kind of a field, or undefined when neither its path nor its name says. */
export function kindOf(slug: string, path: string, field: TextField): TextKind | undefined {
  return byPath[`${slug}:${path}`] ?? byName[field.name]?.[field.type]
}

const defaults = { text, textarea, email, richText } as Record<TextField['type'], Validate>

function limited(field: TextField, kind: TextKind): TextField {
  const rule = textKinds[kind]
  const own = field.validate as Validate | undefined
  const fallback = defaults[field.type]
  const validate: Validate = async (value, options) => {
    const checked =
      field.type === 'richText'
        ? checkText(value ? richTextNodes(value).join('\n') : '', rule)
        : 'hasMany' in field && field.hasMany
          ? true
          : checkText(value, rule)
    if (checked !== true) return checked
    return (own ?? fallback)(value, options)
  }
  // Payload's email field has no `maxLength`: the length is checked above.
  if (field.type === 'richText' || field.type === 'email')
    return { ...field, validate } as TextField
  return { ...field, maxLength: field.maxLength ?? rule.max, validate } as TextField
}

const join = (path: string, name: string) => (path ? `${path}.${name}` : name)

/** The fields with their limits, however deep. `missing` collects the fields without a kind. */
export function withTextLimits(
  fields: Field[],
  slug: string,
  path = '',
  missing?: string[],
): Field[] {
  const deeper = (inner: Field[], innerPath: string) =>
    withTextLimits(inner, slug, innerPath, missing)
  return fields.map((field): Field => {
    switch (field.type) {
      case 'text':
      case 'textarea':
      case 'email':
      case 'richText': {
        const at = join(path, field.name)
        const kind = kindOf(slug, at, field)
        if (!kind) {
          missing?.push(`${slug}:${at} (${field.type})`)
          return field
        }
        return limited(field, kind)
      }
      case 'group':
        return {
          ...field,
          fields: deeper(
            field.fields,
            'name' in field && field.name ? join(path, field.name) : path,
          ),
        } as Field
      case 'row':
      case 'collapsible':
        return { ...field, fields: deeper(field.fields, path) } as Field
      case 'tabs':
        return {
          ...field,
          tabs: field.tabs.map((tab) => ({
            ...tab,
            fields: deeper(tab.fields, 'name' in tab && tab.name ? join(path, tab.name) : path),
          })),
        } as Field
      case 'array':
        return { ...field, fields: deeper(field.fields, join(path, field.name)) }
      case 'blocks':
        return {
          ...field,
          blocks: field.blocks.map((block): Block => ({
            ...block,
            fields: deeper(block.fields, join(join(path, field.name), block.slug)),
          })),
        }
      default:
        return field
    }
  })
}

export const limitedTexts = <C extends CollectionConfig | GlobalConfig>(config: C): C => ({
  ...config,
  fields: withTextLimits(config.fields, config.slug),
})
