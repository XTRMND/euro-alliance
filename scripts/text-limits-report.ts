import config from '@payload-config'
import { getPayload } from 'payload'
import { kindOf } from '@/fields/text-limits'
import { richTextNodes, textValues } from '@/lib/text-fields'
import { type CourseFields, courseRules } from '@/lib/course-rules'
import { checkText, textKinds } from '@/lib/text-rules'

// `pnpm text-limits:report` (Trello #29): every stored value that a text field's limits would
// refuse at its next save, published or draft. Read only. On staging it runs from the seed image
// like the staging seed (docs/seeding.md): `… musev/eac:seed-staging pnpm text-limits:report`.
// Exits with 1 when something must be shortened or cleaned, so the list goes to the client.

const internal = new Set([
  'payload-preferences',
  'payload-migrations',
  'payload-locked-documents',
  'payload-jobs',
  'payload-kv',
  'payload-query-presets',
])

const payload = await getPayload({ config })
// A set: the published version and the latest draft are both read, and often hold the same text.
const problems = new Set<string>()

function check(
  slug: string,
  where: string,
  doc: unknown,
  fields: Parameters<typeof textValues>[0],
) {
  for (const { field, path, value } of textValues(fields, doc)) {
    const kind = kindOf(slug, path, field)
    if (!kind || !value) continue
    const rule = textKinds[kind]
    const text =
      field.type === 'richText'
        ? richTextNodes(value).join('\n')
        : typeof value === 'string'
          ? value
          : ''
    // A course's own rules too (v0.89.0, src/lib/course-rules.ts): «Възрастни, …» under «Възрастни».
    const courseRule = slug === 'courses' ? courseRules[path] : undefined
    const checked = checkText(text, rule)
    const verdict =
      checked === true && courseRule && text ? courseRule(text, doc as CourseFields) : checked
    // A field's own `maxLength` can be below its kind's (the SEO title's 70).
    const own = 'maxLength' in field ? (field.maxLength as number | undefined) : undefined
    const tooLong = own !== undefined && [...text].length > own
    if (verdict !== true || tooLong) {
      const message = verdict !== true ? verdict : `До ${own} знака.`
      problems.add(`${where} ${path}: ${message} «${[...text].slice(0, 60).join('')}»`)
    }
  }
}

for (const collection of payload.config.collections) {
  if (internal.has(collection.slug)) continue
  for (const draft of [false, true]) {
    const { docs } = await payload.find({
      collection: collection.slug as never,
      pagination: false,
      depth: 0,
      locale: 'bg',
      draft,
      overrideAccess: true,
    })
    for (const doc of docs as { id: number | string }[])
      check(collection.slug, `${collection.slug} #${doc.id}`, doc, collection.fields)
  }
}

for (const global of payload.config.globals) {
  for (const draft of [false, true]) {
    const doc = await payload.findGlobal({
      slug: global.slug as never,
      depth: 0,
      locale: 'bg',
      draft,
      overrideAccess: true,
    })
    check(global.slug, global.slug, doc, global.fields)
  }
}

if (problems.size) {
  console.log([...problems].join('\n'))
  console.log(`\n${problems.size} values to shorten or clean before their next save.`)
} else console.log('Every stored text fits its field’s limits.')
process.exit(problems.size ? 1 : 0)
