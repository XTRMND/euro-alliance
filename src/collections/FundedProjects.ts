import type { CollectionConfig } from 'payload'
import { isStaff, publishedOrStaff } from '@/access'
import { slugField } from '@/fields/slug'
import { revalidateCollection } from '@/hooks/revalidate'
import { searchChanged, searchRemoved } from '@/lib/search-records'

// Funded projects (docs/cms-schema.md § 3), shown in Project cards (259:574): the title, facts as
// label and value rows, goals as chips, and the EU logo strip exactly as uploaded (publicity
// rules). Amounts are the official text from the contract («808 140,00 лв (413 195,42 €)»),
// never a number to convert. Every published project is on the Projects page (/about-us/projects,
// Trello #37), current ones first, each in the list's drag order; About shows the first two
// (Trello #36: it listed only those picked in the About global, so a new one never showed). The
// card shows the title, status, facts, goals and logo strip; «Повече за проекта» opens the rest
// (the text, the documents, the programme's disclaimer and an optional photo) in a dialog.
export const FundedProjects: CollectionConfig = {
  slug: 'funded-projects',
  labels: { singular: 'Проект', plural: 'Проекти с финансиране' },
  orderable: true,
  admin: {
    hideAPIURL: true,
    useAsTitle: 'title',
    defaultColumns: ['title', 'stage', 'code', '_status'],
    description:
      'Публикуваните проекти се показват на страницата «Проекти» в този ред, текущите първо, а първите два и на «За нас»: влачете ги, за да го смените. Черновите не се показват.',
  },
  access: { read: publishedOrStaff, create: isStaff, update: isStaff, delete: isStaff },
  versions: { drafts: true },
  hooks: {
    afterChange: [revalidateCollection, searchChanged],
    afterDelete: [revalidateCollection, searchRemoved],
  },
  fields: [
    {
      type: 'tabs',
      tabs: [
        {
          label: 'Карта',
          fields: [
            { name: 'title', type: 'text', label: 'Заглавие', required: true, localized: true },
            {
              // Not `status`: its enum would take the name of the drafts' `_status` enum.
              name: 'stage',
              type: 'select',
              label: 'Състояние',
              required: true,
              defaultValue: 'current',
              options: [
                { label: 'Текущ проект', value: 'current' },
                { label: 'Приключил проект', value: 'finished' },
              ],
              admin: {
                description: 'Текущите са в първия списък на страницата, приключилите във втория.',
              },
            },
            {
              name: 'code',
              type: 'text',
              label: 'Номер на проекта',
              admin: {
                description:
                  'Например BG16RFPR001-1.004-1004. Не се показва в картата: напишете го и в «Данни».',
              },
            },
            {
              name: 'facts',
              type: 'array',
              label: 'Данни',
              admin: {
                description:
                  'Сумите както са в договора, без преобразуване. Ред «Обучения» се попълва сам от курсовете по проекта, щом има такива: написаното в него тогава не се показва.',
              },
              fields: [
                {
                  type: 'row',
                  fields: [
                    {
                      name: 'label',
                      type: 'text',
                      label: 'Надпис',
                      required: true,
                      localized: true,
                    },
                    {
                      name: 'value',
                      type: 'text',
                      label: 'Стойност',
                      required: true,
                      localized: true,
                    },
                  ],
                },
              ],
            },
            {
              name: 'goals',
              type: 'array',
              label: 'Цели',
              fields: [
                { name: 'goal', type: 'text', label: 'Цел', required: true, localized: true },
              ],
            },
            {
              name: 'logoStrip',
              type: 'upload',
              relationTo: 'media',
              label: 'Лента с логата на ЕС',
              filterOptions: { kind: { equals: 'logo' } },
              admin: {
                description:
                  'Файлът точно както е предоставен: без изрязване и промени. Само медия от вид «Лого»; снимката е в «Подробности».',
              },
            },
          ],
        },
        {
          label: 'Подробности',
          description: 'Показват се, когато посетителят отвори «Повече за проекта».',
          fields: [
            {
              name: 'photo',
              type: 'upload',
              relationTo: 'media',
              label: 'Снимка от проекта (по избор)',
              filterOptions: { kind: { equals: 'photo' } },
              admin: { description: 'Показва се в брандовия тон, най-горе в подробностите.' },
            },
            { name: 'description', type: 'richText', label: 'Описание', localized: true },
            {
              name: 'documents',
              type: 'array',
              label: 'Документи',
              labels: { singular: 'документ', plural: 'Документи' },
              fields: [
                { name: 'title', type: 'text', label: 'Заглавие', required: true, localized: true },
                {
                  name: 'file',
                  type: 'upload',
                  relationTo: ['files', 'media'],
                  label: 'Файл',
                  required: true,
                  // «Медия» holds the old site's documents (the import); new ones go to «Файлове».
                  filterOptions: ({ relationTo }) =>
                    relationTo === 'media' ? { mimeType: { equals: 'application/pdf' } } : true,
                  admin: {
                    description: 'Качете нов документ в «Сайт › Файлове» и го изберете тук.',
                  },
                },
              ],
            },
            {
              name: 'professionPage',
              type: 'group',
              label: 'На страницата на професията',
              admin: {
                description:
                  'Показва се на страницата на професия, чиито курсове са по този проект (лентата «Финансиране»).',
              },
              fields: [
                {
                  name: 'courseText',
                  type: 'textarea',
                  label: 'Текст за курсовете',
                  localized: true,
                  admin: {
                    description: 'Например: Курсовете се провеждат по проект „…“, финансиран по …',
                  },
                },
                {
                  name: 'priceNote',
                  type: 'text',
                  label: 'Бележка под цената на курса',
                  localized: true,
                  admin: {
                    description:
                      'Под «Безплатно» на страницата на курс по проекта, например «100% безвъзмездна помощ по Стратегическия план 2023–2027».',
                  },
                },
                {
                  name: 'figures',
                  type: 'array',
                  // The default name's version index runs past Postgres's 63 characters.
                  dbName: 'funded_projects_figures',
                  label: 'Цифри',
                  maxRows: 3,
                  labels: { singular: 'цифра', plural: 'Цифри' },
                  admin: { description: 'До три: стойност, отпусната помощ, продължителност.' },
                  fields: [
                    {
                      type: 'row',
                      fields: [
                        {
                          name: 'value',
                          type: 'text',
                          label: 'Цифра',
                          required: true,
                          localized: true,
                          admin: { description: 'Например «808 140 лв».' },
                        },
                        {
                          name: 'label',
                          type: 'text',
                          label: 'Надпис',
                          required: true,
                          localized: true,
                          admin: { description: 'Например «Стойност на проекта».' },
                        },
                        {
                          name: 'note',
                          type: 'text',
                          label: 'Под надписа',
                          localized: true,
                          admin: { description: 'Например «Стратегически план 2023–2027».' },
                        },
                      ],
                    },
                  ],
                },
              ],
            },
            {
              name: 'disclaimer',
              type: 'textarea',
              label: 'Текст за публичност на програмата',
              localized: true,
              admin: {
                description:
                  'Дословно от договора: с чия финансова подкрепа е проектът и кой носи отговорност за съдържанието.',
              },
            },
          ],
        },
      ],
    },
    {
      ...slugField('title'),
      admin: {
        position: 'sidebar',
        description:
          'Попълва се от заглавието, ако е празно. Връзката към проекта е /about-us/projects?proekt=<адрес>.',
      },
    },
  ],
}
