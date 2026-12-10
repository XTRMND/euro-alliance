import type { CollectionConfig } from 'payload'
import { isStaff, publishedOrStaff } from '@/access'
import { revalidateCollection } from '@/hooks/revalidate'

// Programmes for pedagogical specialists under Наредба 12 (docs/cms-schema.md § 3), listed on one
// sheet on «Педагогически специалисти» (836:6572, Trello #52) in the official order 01–29, with
// the old site's full titles. The order here is the page's order: drag the rows in the admin.
// There is no theme: the five themes of the first build were ours, not the old site's. Hours and
// credits per programme aren't on the page (Figma doesn't show them) and stay empty until the
// client gives them.
export const TeacherProgrammes: CollectionConfig = {
  slug: 'teacher-programmes',
  labels: { singular: 'Програма за учители', plural: 'Програми за учители' },
  orderable: true,
  admin: {
    hideAPIURL: true,
    useAsTitle: 'title',
    defaultColumns: ['number', 'title'],
    description:
      'Програмите на страницата «Педагогически специалисти», в този ред (подреждат се с влачене).',
  },
  access: { read: publishedOrStaff, create: isStaff, update: isStaff, delete: isStaff },
  versions: { drafts: true },
  hooks: { afterChange: [revalidateCollection], afterDelete: [revalidateCollection] },
  fields: [
    {
      name: 'number',
      type: 'text',
      label: 'Номер',
      required: true,
      admin: { description: 'Номерът от официалния списък, както е даден (например 01).' },
    },
    { name: 'title', type: 'text', label: 'Програма', required: true, localized: true },
    {
      type: 'row',
      fields: [
        { name: 'hours', type: 'number', label: 'Учебни часа', min: 1 },
        { name: 'credits', type: 'number', label: 'Кредити', min: 1, max: 3 },
      ],
    },
  ],
}
