import type { CollectionConfig } from 'payload'
import { isStaff, publishedOrStaff } from '@/access'
import { revalidateCollection } from '@/hooks/revalidate'
import { sampleKindOptions } from '@/lib/professions'

// Documents and licences (docs/cms-schema.md § 3) shown as Document photos (193:351) on the About
// page: the client's licences and certificates, and sample diplomas. The scan is the picture; a
// visitor opens it in full size. Ordered by dragging in the admin.
export const Documents: CollectionConfig = {
  slug: 'documents',
  labels: { singular: 'Документ', plural: 'Документи и лицензи' },
  orderable: true,
  admin: {
    hideAPIURL: true,
    useAsTitle: 'title',
    defaultColumns: ['title', 'type', 'sampleKind'],
  },
  access: { read: publishedOrStaff, create: isStaff, update: isStaff, delete: isStaff },
  versions: { drafts: true },
  hooks: { afterChange: [revalidateCollection], afterDelete: [revalidateCollection] },
  fields: [
    { name: 'title', type: 'text', label: 'Надпис', required: true, localized: true },
    {
      name: 'type',
      type: 'select',
      label: 'Вид',
      required: true,
      options: [
        { value: 'licence', label: 'Лиценз' },
        { value: 'certificate', label: 'Сертификат' },
        { value: 'sample', label: 'Образец' },
      ],
    },
    // Which document a sample shows (Trello #27): a profession's page shows the sample of the
    // document its course ends with, «Свидетелство» for the whole profession, «Удостоверение»
    // for a part.
    {
      name: 'sampleKind',
      type: 'select',
      label: 'Образец на',
      options: sampleKindOptions,
      admin: {
        condition: (_, siblingData) => siblingData?.type === 'sample',
        description:
          'Страницата на професия показва образеца на документа, с който завършва курсът.',
      },
      validate: (value: unknown, { siblingData }: { siblingData: { type?: string } }) =>
        siblingData?.type !== 'sample' || Boolean(value) || 'Изберете кой документ е това.',
    },
    {
      name: 'scan',
      type: 'upload',
      relationTo: 'media',
      label: 'Сканиран документ',
      required: true,
      filterOptions: { kind: { equals: 'scan' } },
      admin: { description: 'Показва се както е, без оцветяване.' },
    },
  ],
}
