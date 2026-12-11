import type { CollectionConfig } from 'payload'
import { isStaff, shownOrStaff } from '@/access'
import { availabilityField } from '@/fields/availability'
import { availabilityEndpoints } from '@/lib/set-availability'
import { revalidateCollection } from '@/hooks/revalidate'

// Programmes for pedagogical specialists under Наредба 12 (docs/cms-schema.md § 3), listed on one
// sheet on «Педагогически специалисти» (836:6572, Trello #52) in the official order 01–29, with
// the old site's full titles and codes (38010001–38010029, shown before each title since Trello
// #68). The order here is the page's order: drag the rows in the admin.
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
    defaultColumns: ['number', 'code', 'title', 'availability'],
    description:
      'Програмите на страницата «Педагогически специалисти», в този ред (подреждат се с влачене). Всяка може да се скрие от страницата със «Скрий…».',
  },
  // A programme hidden with «Скрий» (Trello #61) leaves the list; the bubble counts what's left.
  access: { read: shownOrStaff, create: isStaff, update: isStaff, delete: isStaff },
  versions: { drafts: true },
  endpoints: availabilityEndpoints('teacher-programmes'),
  hooks: { afterChange: [revalidateCollection], afterDelete: [revalidateCollection] },
  fields: [
    { ...availabilityField, label: 'На сайта' } as typeof availabilityField,
    {
      name: 'number',
      type: 'text',
      label: 'Номер',
      required: true,
      admin: { description: 'Номерът от официалния списък, както е даден (например 01).' },
    },
    {
      name: 'code',
      type: 'text',
      label: 'Код',
      admin: {
        description:
          'Кодът на програмата, както е на стария сайт (например 38010001). Показва се пред името.',
      },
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
