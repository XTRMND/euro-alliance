import type { CollectionConfig, Field } from 'payload'
import { isStaff, shownOrStaff } from '@/access'
import { availabilityField } from '@/fields/availability'
import { availabilityEndpoints } from '@/lib/set-availability'
import { revalidateCollection } from '@/hooks/revalidate'
import { searchChanged, searchRemoved } from '@/lib/search-records'
import { inForm } from '@/fields/in-form'
import { metaField } from '@/fields/meta'
import { slugField } from '@/fields/slug'
import { degreeOptions } from '@/lib/professions'
import { professionCodeOptions, professionDirection } from '@/lib/napoo'
import { topicOptions } from './Courses'
import { inHeading } from '@/fields/highlight'

// ЦПО professions (docs/cms-schema.md § 3): the list on «Професии и специалности», one row per
// profession in its direction's card (236:3755). The order here is the page's order: drag the
// rows in the admin; a direction's card comes where its first profession is. Since v0.40.0
// (Trello #27) a profession owns its courses (a course's «Професия» and «Степен») and has its
// degrees as rows (hours of the whole profession, the document, who may take part), and what its
// page shares across its courses: the long text, the brochure, the steps and the benefits.
const stepsField: Field = {
  name: 'steps',
  type: 'array',
  label: 'Стъпки за включване',
  labels: { singular: 'стъпка', plural: 'Стъпки' },
  fields: [{ name: 'text', type: 'text', label: 'Стъпка', required: true, localized: true }],
}

const benefitsField: Field = {
  name: 'benefits',
  type: 'array',
  label: 'Какво получават завършилите',
  labels: { singular: 'предимство', plural: 'Предимства' },
  maxRows: 6,
  admin: { description: 'До шест: три вляво и три вдясно от документа.' },
  fields: [
    { name: 'title', type: 'text', label: 'Заглавие', required: true, localized: true },
    { name: 'text', type: 'textarea', label: 'Текст', localized: true },
  ],
}

export const Professions: CollectionConfig = {
  slug: 'professions',
  labels: { singular: 'Професия', plural: 'Професии (ЦПО)' },
  orderable: true,
  admin: {
    hideAPIURL: true,
    useAsTitle: 'name',
    defaultColumns: ['name', 'code', 'directionCode', 'coursesOverview', 'availability'],
    description:
      'Лицензираните професии, в този ред (подреждат се с влачене). На сайта професия се вижда чрез курсовете си: в «Професии» и на своята страница.',
  },
  access: { read: shownOrStaff, create: isStaff, update: isStaff, delete: isStaff },
  versions: { drafts: true },
  endpoints: availabilityEndpoints('professions'),
  hooks: {
    // The direction follows the code, in Bulgarian: the list is НАПОО's (English later).
    beforeChange: [
      ({ data, req }) => {
        const direction = professionDirection(data.code)
        if (!direction) return data
        data.directionCode = direction.code
        if (!req.locale || req.locale === 'bg') data.directionName = direction.name
        return data
      },
    ],
    afterChange: [revalidateCollection, searchChanged],
    afterDelete: [revalidateCollection, searchRemoved],
  },
  fields: [
    availabilityField,
    // The list's column: the profession's courses by degree, «Цяла» / «Част» and the hours.
    {
      name: 'coursesOverview',
      type: 'ui',
      label: 'Курсове',
      admin: {
        components: {
          Cell: '@/components/admin/ProfessionCoursesCell#ProfessionCoursesCell',
        },
      },
    },
    // Tabs only lay the form out (Trello #27): «Професия» is the list's row, «Страница» the
    // profession's page (from v0.41.0), «SEO и адрес» its address.
    {
      type: 'tabs',
      tabs: [
        {
          label: 'Професия',
          fields: [
            // The code is picked from НАПОО's list, and the direction follows from it (v0.93.0).
            {
              type: 'row',
              fields: [
                {
                  name: 'code',
                  type: 'select',
                  label: 'Код на професията',
                  required: true,
                  unique: true,
                  options: professionCodeOptions,
                  // A string in the types, not a union of the list's 194 codes.
                  typescriptSchema: [() => ({ type: 'string' })],
                  admin: {
                    description:
                      'От списъка на професиите на НАПОО (2024, в сила от 01.01.2026). Търси се по код или по име.',
                  },
                },
                {
                  name: 'name',
                  type: 'text',
                  label: 'Професия',
                  required: true,
                  localized: true,
                  admin: { description: 'Името на сайта.' },
                },
              ],
            },
            {
              type: 'row',
              fields: [
                // Set by the hook from the code, never typed: required for the types and the
                // site, and nothing to check in the form (an empty one on a new profession
                // mustn't stop its first save).
                {
                  name: 'directionCode',
                  type: 'text',
                  label: 'Код на направлението',
                  required: true,
                  validate: () => true as const,
                  admin: { readOnly: true, description: 'По кода на професията.' },
                },
                {
                  name: 'directionName',
                  type: 'text',
                  label: 'Професионално направление',
                  required: true,
                  localized: true,
                  validate: () => true as const,
                  admin: { readOnly: true, description: 'По кода на професията.' },
                },
              ],
            },
            {
              name: 'topic',
              type: 'select',
              label: 'Стикер',
              options: topicOptions,
              admin: {
                description:
                  'Стикерът на професията: в началото на страницата ѝ и на бележника. Един стикер, едно значение.',
              },
            },
            {
              name: 'degrees',
              type: 'array',
              label: 'Степени на професионална квалификация',
              labels: { singular: 'степен', plural: 'Степени' },
              minRows: 1,
              required: true,
              admin: {
                description:
                  'По един ред за всяка степен от лиценза. Курсовете по професията избират една от тях.',
                components: { RowLabel: '@/components/admin/RowLabel#DegreeRowLabel' },
              },
              fields: [
                {
                  type: 'row',
                  fields: [
                    {
                      name: 'degree',
                      type: 'select',
                      label: 'Степен',
                      required: true,
                      options: degreeOptions,
                    },
                    {
                      name: 'fullHours',
                      type: 'number',
                      label: 'Хорариум на цялата професия',
                      min: 1,
                      admin: {
                        description:
                          'Учебни часове за цялата професия в тази степен. По избор: курс за част от професията показва «50 от 100 ч.».',
                      },
                    },
                  ],
                },
                {
                  name: 'document',
                  type: 'text',
                  label: 'Документ за цялата професия',
                  localized: true,
                  admin: {
                    description:
                      'Празно: «Свидетелство за професионална квалификация» с номера на степента.',
                  },
                },
                {
                  name: 'entryRequirements',
                  type: 'array',
                  label: 'Кой може да участва',
                  labels: { singular: 'условие', plural: 'Условия' },
                  fields: [
                    {
                      name: 'text',
                      type: 'textarea',
                      label: 'Условие',
                      required: true,
                      localized: true,
                    },
                  ],
                },
                {
                  type: 'collapsible',
                  label: 'Различно за тази степен (по избор)',
                  admin: {
                    initCollapsed: true,
                    description:
                      'Празно: стъпките и предимствата от «Страница». Попълнено: за тази степен се показват тези.',
                  },
                  fields: [stepsField, benefitsField],
                },
              ],
              validate: (rows: unknown) => {
                const degrees = Array.isArray(rows)
                  ? rows.map((row) => (row as { degree?: string }).degree)
                  : []
                return (
                  new Set(degrees).size === degrees.length || 'Всяка степен може да е само веднъж.'
                )
              },
            },
            {
              name: 'courses',
              type: 'join',
              collection: 'courses',
              on: 'profession',
              label: 'Курсове по професията',
              // By the degree: sorting a join by a localized field (the title) on a collection
              // with drafts makes Payload 3.92 write invalid SQL.
              defaultSort: 'degree',
              defaultLimit: 50,
              admin: {
                defaultColumns: ['title', 'degree', 'scope', 'category', '_status'],
                description:
                  'Курсовете с тази професия. Нов курс се добавя от «Курсове», с професия и степен.',
                allowCreate: false,
              },
            },
          ],
        },
        {
          label: 'Страница',
          description:
            'Страницата на професията: общото за всичките ѝ курсове. Курсовете са в «Курсове», с професия и степен.',
          fields: [
            {
              name: 'highlight',
              type: 'text',
              label: 'Подчертана фраза в заглавието',
              localized: true,
              // The page's heading is the profession's name.
              validate: inHeading('name'),
              admin: {
                description:
                  'Част от името, която заглавието на страницата подчертава с пясъчен маркер, например «растителна защита». Празно: без маркер.',
              },
            },
            {
              name: 'longText',
              type: 'richText',
              label: 'За професията',
              localized: true,
              admin: {
                description:
                  'Свободен текст на бележника: заглавия, абзаци, списъци, връзки. Цитатът се показва като ръкописна бележка.',
              },
            },
            {
              name: 'brochure',
              type: 'upload',
              relationTo: 'files',
              label: 'Брошура (PDF)',
              filterOptions: { mimeType: { equals: 'application/pdf' } },
              admin: { description: 'Качете я в «Сайт › Файлове» и я изберете тук.' },
            },
            stepsField,
            benefitsField,
          ],
        },
        {
          label: 'SEO и адрес',
          fields: [
            inForm({
              ...slugField('name'),
              admin: {
                description:
                  'Попълва се от името, ако е празно. Две професии с едно име (Хотелиерство) имат кода в адреса.',
              },
            }),
            inForm(metaField()),
          ],
        },
      ],
    },
  ],
}
