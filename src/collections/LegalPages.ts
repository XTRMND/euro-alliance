import { BlocksFeature, lexicalEditor } from '@payloadcms/richtext-lexical'
import { namedBlock } from '@/fields/row-labels'
import { withEditorLink } from '@/fields/editor-link'
import type { Block, CollectionBeforeChangeHook, CollectionConfig } from 'payload'
import { isStaff, publishedOrStaff } from '@/access'
import { destinationOptions } from '@/lib/destinations'
import { revalidateCollection } from '@/hooks/revalidate'
import { searchChanged, searchRemoved } from '@/lib/search-records'
import { metaField } from '@/fields/meta'
import { inHeading } from '@/fields/highlight'
import { startOfTodayInSofia } from '@/lib/format'

// Legal pages (docs/cms-schema.md § 3): the privacy policy (218:2842) and the cookie policy
// (224:3208), one document each, at fixed addresses (routes.privacy(), routes.cookies()). The text
// is a list of sections: each has its H2, a shorter label for the contents rail (Figma's labels
// are shorter than the headings) and its body. Besides paragraphs, numbered lists and links, a
// body takes a table (the cookie categories) and a link button to another page. Versions are kept
// so every change is traceable.

/** A table (224:3350): a header row and rows of cells; on a phone each row stacks. */
const LegalTable: Block = {
  slug: 'legalTable',
  labels: { singular: 'Таблица', plural: 'Таблици' },
  fields: [
    {
      name: 'columns',
      type: 'array',
      label: 'Колони',
      minRows: 2,
      maxRows: 4,
      fields: [{ name: 'label', type: 'text', label: 'Заглавие на колоната', required: true }],
    },
    {
      name: 'rows',
      type: 'array',
      label: 'Редове',
      minRows: 1,
      fields: [
        {
          name: 'cells',
          type: 'array',
          label: 'Клетки',
          admin: { description: 'По една клетка за всяка колона, в същия ред.' },
          fields: [{ name: 'text', type: 'textarea', label: 'Текст', required: true }],
        },
      ],
    },
  ],
}

/** A link button (Button Style=Link, 18:28) to a page of the site. */
const LegalLink: Block = {
  slug: 'legalLink',
  labels: { singular: 'Бутон-връзка', plural: 'Бутони-връзки' },
  fields: [
    {
      type: 'row',
      fields: [
        { name: 'label', type: 'text', label: 'Текст', required: true },
        {
          name: 'destination',
          type: 'select',
          label: 'Води към',
          required: true,
          options: destinationOptions,
        },
      ],
    },
  ],
}

/** What a visitor reads of a policy, as one string: the title, the line under it, the sections. */
export function policyText(doc: Record<string, unknown> | undefined): string {
  const out: string[] = []
  const walk = (value: unknown) => {
    if (typeof value === 'string') return
    if (Array.isArray(value)) return value.forEach(walk)
    if (value && typeof value === 'object') {
      const node = value as Record<string, unknown>
      if (typeof node.text === 'string') out.push(node.text)
      if (node.fields && typeof node.fields === 'object') {
        const { url, destination } = node.fields as Record<string, unknown>
        if (typeof url === 'string') out.push(url)
        if (typeof destination === 'string') out.push(destination)
      }
      for (const [key, child] of Object.entries(node)) if (key !== 'fields') walk(child)
    }
  }
  for (const key of ['title', 'kicker'] as const)
    if (typeof doc?.[key] === 'string') out.push(doc[key] as string)
  for (const section of (doc?.sections as Record<string, unknown>[] | undefined) ?? []) {
    out.push(String(section.heading ?? ''), String(section.tocLabel ?? ''))
    walk(section.body)
  }
  return out.join('\u0000')
}

const sameDay = (a: unknown, b: unknown) =>
  (typeof a === 'string' && a ? a.slice(0, 10) : '') ===
  (typeof b === 'string' && b ? b.slice(0, 10) : '')

/**
 * «Последна актуализация» follows the text (the user, 17.12.2026: the policies promise «дата на
 * последната промяна», and it showed only when someone remembered to set it): a save that changes
 * what a visitor reads sets it to today, unless the same save set the date by hand. A new policy
 * without a date gets today's.
 */
const dateFollowsText: CollectionBeforeChangeHook = ({ data, originalDoc, operation }) => {
  if (operation === 'create') {
    if (!data.updatedOn) data.updatedOn = startOfTodayInSofia()
    return data
  }
  const merged = { ...originalDoc, ...data }
  if (
    policyText(merged) !== policyText(originalDoc) &&
    sameDay(data.updatedOn ?? originalDoc?.updatedOn, originalDoc?.updatedOn)
  )
    data.updatedOn = startOfTodayInSofia()
  return data
}

export const LegalPages: CollectionConfig = {
  slug: 'legal-pages',
  labels: { singular: 'Правна страница', plural: 'Правни страници' },
  admin: {
    hideAPIURL: true,
    useAsTitle: 'title',
    defaultColumns: ['title', 'page', 'updatedOn'],
  },
  access: { read: publishedOrStaff, create: isStaff, update: isStaff, delete: isStaff },
  versions: { drafts: true, maxPerDoc: 50 },
  hooks: {
    beforeChange: [dateFollowsText],
    afterChange: [revalidateCollection, searchChanged],
    afterDelete: [revalidateCollection, searchRemoved],
  },
  fields: [
    metaField(),
    {
      name: 'page',
      type: 'select',
      label: 'Страница',
      required: true,
      unique: true,
      options: [
        { value: 'privacy', label: 'Защита на личните данни (/about-us/personal-data-gdpr)' },
        { value: 'cookies', label: 'Политика за бисквитките (/cookies)' },
      ],
      admin: { position: 'sidebar' },
    },
    {
      name: 'updatedOn',
      type: 'date',
      label: 'Последна актуализация',
      admin: {
        position: 'sidebar',
        date: { pickerAppearance: 'dayOnly', displayFormat: 'dd.MM.yyyy' },
        description:
          'Показва се под текста. Сменя се сама, когато при запис текстът е променен; може да се смени и на ръка.',
      },
    },
    {
      name: 'pdf',
      type: 'upload',
      relationTo: 'media',
      label: 'PDF',
      filterOptions: { mimeType: { equals: 'application/pdf' } },
      admin: {
        position: 'sidebar',
        description: 'По избор: за бутона «Изтегли като PDF». Без файл бутонът не се показва.',
      },
    },
    {
      type: 'row',
      fields: [
        { name: 'title', type: 'text', label: 'Заглавие', required: true, localized: true },
        {
          name: 'highlight',
          type: 'text',
          label: 'Подчертана фраза',
          localized: true,
          validate: inHeading('title'),
          admin: { description: 'Част от заглавието.' },
        },
      ],
    },
    {
      name: 'kicker',
      type: 'text',
      label: 'Ред под заглавието',
      localized: true,
      admin: { description: 'Показва се с главни букви.' },
    },
    {
      name: 'sections',
      type: 'array',
      label: 'Раздели',
      minRows: 1,
      labels: { singular: 'Раздел', plural: 'Раздели' },
      fields: [
        {
          type: 'row',
          fields: [
            { name: 'heading', type: 'text', label: 'Заглавие', required: true, localized: true },
            {
              name: 'tocLabel',
              type: 'text',
              label: 'В съдържанието',
              localized: true,
              admin: { description: 'По избор: по-кратко име за съдържанието отстрани.' },
            },
          ],
        },
        {
          name: 'body',
          type: 'richText',
          label: 'Текст',
          localized: true,
          editor: lexicalEditor({
            features: ({ defaultFeatures }) => [
              ...withEditorLink(defaultFeatures).filter(
                (feature) => !['heading', 'upload', 'relationship'].includes(feature.key),
              ),
              BlocksFeature({ blocks: [LegalTable, LegalLink].map(namedBlock) }),
            ],
          }),
        },
      ],
    },
  ],
}
