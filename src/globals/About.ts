import type { Field, GlobalConfig } from 'payload'
import { anyone, isStaff } from '@/access'
import { revalidateGlobal } from '@/hooks/revalidate'
import { searchChangedGlobal } from '@/lib/search-records'
import { destinationOptions } from '@/lib/destinations'
import { historyStickerOptions } from '@/lib/history-stickers'
import { inForm } from '@/fields/in-form'
import { metaField } from '@/fields/meta'
import { inHeading } from '@/fields/highlight'

// The About page (190:2677 / 210:2395): a fixed set of sections in the subnav's order, each a
// group. An empty field hides its element; a section without content hides itself and its
// subnav item. Licences and samples come from Documents, projects from Funded projects.

const text = (name: string, label: string, extra: Partial<Field> = {}): Field =>
  ({ name, type: 'text', label, localized: true, ...extra }) as Field

const textarea = (name: string, label: string): Field => ({
  name,
  type: 'textarea',
  label,
  localized: true,
})

const lines = (name: string, label: string): Field => ({
  name,
  type: 'array',
  label,
  fields: [text('text', 'Текст', { required: true })],
})

const link = (name: string, label: string): Field => ({
  name,
  type: 'group',
  label,
  fields: [
    {
      type: 'row',
      fields: [
        text('label', 'Текст'),
        { name: 'destination', type: 'select', label: 'Води към', options: destinationOptions },
      ],
    },
  ],
})

const head = (withLead = true): Field[] => [
  { type: 'row', fields: [text('kicker', 'Надзаглавие'), text('heading', 'Заглавие')] },
  ...(withLead ? [textarea('lead', 'Въвеждащ текст')] : []),
]

/** A heading with its one highlighted phrase (Trello #40's sections). */
const headWithHighlight = (): Field[] => [
  {
    type: 'row',
    fields: [
      text('kicker', 'Надзаглавие'),
      text('heading', 'Заглавие'),
      text('highlight', 'Подчертано', {
        admin: { description: 'Една дума или фраза от заглавието.' },
      }),
    ],
  },
  textarea('lead', 'Въвеждащ текст'),
]

/** A tile of «Стандарти» (Trello #40): its words; the drawing above them is the site's. */
const tile = (name: string, label: string, description: string, parts: string[]): Field => ({
  name,
  type: 'group',
  label,
  admin: { description },
  fields: [
    ...(parts.includes('figure')
      ? [
          {
            type: 'row',
            fields: [
              text('kicker', 'Надзаглавие'),
              text('figure', 'Число'),
              text('figureLabel', 'Под числото'),
            ],
          } as Field,
        ]
      : [text('title', 'Заглавие')]),
    textarea('caption', 'Текст'),
  ],
})

export const About: GlobalConfig = {
  slug: 'about',
  admin: { hideAPIURL: true },
  label: 'За нас',
  access: { read: anyone, update: isStaff },
  hooks: { afterChange: [revalidateGlobal, searchChangedGlobal] },
  fields: [
    // «Admin · 10 За нас» (375:2345): the page is edited section by section, picked from a rail
    // beside the form. Each section is a tab with its group's name, so the data keeps its shape.
    {
      type: 'tabs',
      admin: { className: 'section-rail' },
      tabs: [
        {
          name: 'hero',
          label: 'Начало',
          description: 'Начало на страницата',
          fields: [
            text('kicker', 'Надзаглавие'),
            {
              type: 'row',
              fields: [
                text('title', 'Заглавие'),
                text('highlight', 'Подчертана фраза', {
                  validate: inHeading('title'),
                  admin: { description: 'Част от заглавието.' },
                }),
              ],
            },
            textarea('lead', 'Текст'),
            {
              name: 'photo',
              type: 'upload',
              relationTo: 'media',
              label: 'Снимка в «скъсаната хартия»',
              filterOptions: { kind: { equals: 'photo' } },
            },
            link('primary', 'Бутон'),
            link('secondary', 'Връзка'),
          ],
        },
        {
          name: 'history',
          label: 'История',
          fields: [
            ...headWithHighlight(),
            {
              name: 'items',
              type: 'array',
              label: 'Събития',
              labels: { singular: 'събитие', plural: 'Събития' },
              admin: {
                description:
                  'Събитията от една година се показват заедно, под годината, като спирка по линията. Стикерът е по избор: от първото събитие на годината, което има такъв; без стикер годината е точка на линията.',
              },
              fields: [
                {
                  type: 'row',
                  fields: [
                    { name: 'year', type: 'text', label: 'Година', required: true },
                    text('title', 'Заглавие', { required: true }),
                  ],
                },
                textarea('text', 'Текст'),
                {
                  name: 'sticker',
                  type: 'select',
                  label: 'Стикер (по избор)',
                  options: [...historyStickerOptions],
                },
                {
                  name: 'image',
                  type: 'upload',
                  relationTo: 'media',
                  label: 'Картина (по избор)',
                  // Not shown since the journey (v0.49.0): out of the editors' way (the user,
                  // 09.12.2026). The field and the pictures already chosen are kept.
                  admin: { hidden: true },
                  filterOptions: { kind: { in: ['scan', 'photo'] } },
                },
              ],
            },
            // Not shown since v0.57.1 (the user, 09.12.2026: the journey ends with its last
            // milestone). The field and its text are kept, out of the editors' way.
            { ...textarea('closing', 'Заключителен абзац'), admin: { hidden: true } } as Field,
          ],
        },
        {
          name: 'figures',
          label: 'В цифри',
          fields: [
            {
              type: 'row',
              fields: [
                text('heading', 'Заглавие'),
                text('highlight', 'Подчертано', {
                  admin: { description: 'Една дума или фраза от заглавието.' },
                }),
              ],
            },
            {
              name: 'items',
              type: 'array',
              label: 'Числа',
              admin: {
                description:
                  'Само официални числа. Първото число е голямата плочка; останалите се подреждат по реда си (от 3 до 8 числа изглеждат най-добре).',
              },
              fields: [
                {
                  type: 'row',
                  fields: [
                    { name: 'figure', type: 'text', label: 'Число', required: true },
                    text('label', 'Надпис', { required: true }),
                  ],
                },
              ],
            },
          ],
        },
        {
          name: 'statement',
          label: 'Кого обучаваме',
          fields: [
            {
              type: 'row',
              fields: [
                text('before', 'Заглавие, начало'),
                text('highlight', 'Подчертано'),
                text('after', 'Край'),
              ],
            },
            lines('audiences', 'Кого'),
            textarea('note', 'Бележка'),
            {
              name: 'photos',
              type: 'array',
              label: 'Снимки',
              maxRows: 3,
              fields: [
                {
                  name: 'photo',
                  type: 'upload',
                  relationTo: 'media',
                  label: 'Снимка',
                  required: true,
                  filterOptions: { kind: { equals: 'photo' } },
                },
                text('caption', 'Надпис'),
              ],
            },
          ],
        },
        {
          name: 'team',
          label: 'Екип',
          // Off the About page since Trello #35; the content stays here for when it comes back.
          description: 'Не се показва на сайта засега. Съдържанието се пази тук.',
          fields: [
            ...head(false),
            textarea('quote', 'Цитат'),
            {
              name: 'values',
              type: 'array',
              label: 'Качества',
              maxRows: 3,
              fields: [text('title', 'Заглавие', { required: true }), textarea('text', 'Текст')],
            },
          ],
        },
        {
          name: 'standards',
          label: 'Стандарти',
          description:
            'Седем плочки. Рисунката над текста е на сайта: масата и местата (от числото, напр. «6–12»), знамената на езиците с публикувана страница, програмите като етикети, сканираните лиценз и сертификат от «Лицензи», нивата A1–C2 и вноските. Плочка без заглавие и без число не се показва.',
          fields: [
            ...headWithHighlight(),
            tile('groups', 'Групи и преподаватели', 'Широката плочка с масата.', ['figure']),
            tile('languages', 'Езици', 'Със знамената.', []),
            tile('centres', 'Учебни центрове', 'Тъмносинята плочка.', ['figure']),
            {
              name: 'programmes',
              type: 'group',
              label: 'Програми',
              admin: { description: 'С етикетите.' },
              fields: [
                text('title', 'Заглавие'),
                textarea('caption', 'Текст'),
                lines('tags', 'Етикети'),
              ],
            },
            tile('licence', 'Лиценз', 'Със сканираните документи.', []),
            tile('approach', 'Подход', 'Със скалата A1–C2.', []),
            tile('payment', 'Плащане', 'С вноските.', []),
          ],
        },
        {
          name: 'licences',
          label: 'Лицензи',
          description: 'Лицензи и сертификати',
          fields: [
            ...head(),
            {
              name: 'documents',
              type: 'relationship',
              relationTo: 'documents',
              hasMany: true,
              label: 'Документи',
            },
            {
              name: 'links',
              type: 'array',
              label: 'Връзки',
              fields: [
                {
                  type: 'row',
                  fields: [
                    text('label', 'Текст', { required: true }),
                    {
                      name: 'destination',
                      type: 'select',
                      label: 'Води към',
                      options: destinationOptions,
                    },
                  ],
                },
              ],
            },
          ],
        },
        {
          name: 'documents',
          label: 'Документи',
          description: 'Документи след курса',
          fields: [
            ...head(false),
            lines('items', 'Документи'),
            {
              name: 'fees',
              type: 'group',
              label: 'Такси (тъмното каре)',
              fields: [
                text('text', 'Първи ред'),
                text('duplicate', 'Дубликат'),
                textarea('note', 'Бележка'),
              ],
            },
            {
              name: 'samples',
              type: 'relationship',
              relationTo: 'documents',
              hasMany: true,
              maxRows: 3,
              label: 'Образци',
            },
          ],
        },
        {
          name: 'projects',
          label: 'Проекти',
          // The section shows the first two published projects in «За нас › Проекти»'s drag order
          // and links to the Projects page (/about-us/projects, Trello #37), which lists them all.
          description: 'Първите два публикувани проекта и връзка към страницата с всички',
          fields: [
            ...head(false),
            {
              name: 'page',
              type: 'group',
              label: 'Страница «Проекти»',
              admin: { description: 'Началото на страницата /about-us/projects.' },
              fields: [
                text('kicker', 'Надзаглавие'),
                {
                  type: 'row',
                  fields: [
                    text('heading', 'Заглавие'),
                    text('highlight', 'Подчертана фраза', {
                      validate: inHeading('heading'),
                      admin: { description: 'Част от заглавието, на пясъчен маркер.' },
                    }),
                  ],
                },
                textarea('lead', 'Въвеждащ текст'),
              ],
            },
          ],
        },
        { label: 'SEO', fields: [inForm(metaField())] },
      ],
    },
  ],
}
