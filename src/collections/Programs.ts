import type { CollectionConfig } from 'payload'
import { isStaff, shownOrStaff } from '@/access'
import { availabilityField } from '@/fields/availability'
import { isHideableProgram } from '@/lib/availability'
import { availabilityEndpoints } from '@/lib/set-availability'
import { anchorPattern, programBlocks } from '@/blocks'
import { topicOptions } from '@/collections/Courses'
import { slugField } from '@/fields/slug'
import { revalidateCollection } from '@/hooks/revalidate'
import { searchChanged, searchRemoved } from '@/lib/search-records'
import { destinationOptions } from '@/lib/destinations'
import { languages } from '@/lib/routes'
import { inForm } from '@/fields/in-form'
import { metaField } from '@/fields/meta'
import { adminEditedAtField, markAdminEdit } from '@/hooks/admin-edits'
import { inHeading, phraseNumber } from '@/fields/highlight'
import { cefrLevels } from '@/lib/course-levels'
import { checkLevelTestRange, isLevelTestUrl, levelTestUrlError } from '@/lib/level-test'

// Program pages (docs/cms-schema.md § 3). A language program (one per language and audience,
// /language-education/{audience}/{language}) gets the notebook hero with its flag; every other
// type has one page (/vouchers, /professional-education/professions-and-specialty …, and
// /translations for the translation agency) with the course-page hero: a sticker and a count
// bubble. The sections are blocks.

const languageLabels = {
  english: 'Английски',
  german: 'Немски',
  french: 'Френски',
  spanish: 'Испански',
  italian: 'Италиански',
  bulgarian: 'Български',
  russian: 'Руски',
}

const isLanguage = (data: { type?: string } | undefined) => data?.type === 'language'

export const Programs: CollectionConfig = {
  slug: 'programs',
  labels: { singular: 'Програма', plural: 'Програми' },
  admin: {
    hideAPIURL: true,
    useAsTitle: 'title',
    defaultColumns: ['title', 'type', 'language', 'audience', '_status'],
  },
  // Published and not hidden with «Скрий» (Trello #61: a page with its own courses can be hidden
  // once they all are).
  access: { read: shownOrStaff, create: isStaff, update: isStaff, delete: isStaff },
  versions: { drafts: true },
  endpoints: availabilityEndpoints('programs'),
  hooks: {
    beforeChange: [markAdminEdit],
    afterChange: [revalidateCollection, searchChanged],
    afterDelete: [revalidateCollection, searchRemoved],
    beforeValidate: [
      // One page per language and audience, and one per other type.
      async ({ data, req, originalDoc }) => {
        const type = data?.type ?? originalDoc?.type
        if (!type) return data
        const language = isLanguage({ type })
        if (language && (!data?.language || !data.audience)) return data
        const { docs } = await req.payload.find({
          collection: 'programs',
          where: {
            and: [
              { type: { equals: type } },
              ...(language
                ? [
                    { language: { equals: data?.language } },
                    { audience: { equals: data?.audience } },
                  ]
                : []),
              ...(originalDoc?.id ? [{ id: { not_equals: originalDoc.id } }] : []),
            ],
          },
          depth: 0,
          limit: 1,
          draft: true,
          req,
        })
        if (docs.length > 0) {
          throw new Error(
            language
              ? 'Вече има програма за този език и аудитория.'
              : 'Вече има програма от този вид.',
          )
        }
        return data
      },
    ],
  },
  fields: [
    adminEditedAtField,
    // «Провежда се», for the pages that are a profession in the user's sense: the teachers', the
    // computer courses' and the farmers' (src/lib/availability.ts). The others can't be hidden.
    {
      ...availabilityField,
      label: 'На сайта',
      admin: {
        ...availabilityField.admin,
        condition: (data) => isHideableProgram(data?.type),
      },
    } as typeof availabilityField,
    // The edit screen's tabs («Admin · 08 Програма», 373:1726). They only lay the form out: the
    // data keeps its shape.
    {
      type: 'tabs',
      tabs: [
        {
          label: 'Начало на страницата',
          fields: [
            {
              name: 'title',
              type: 'text',
              label: 'Заглавие (в админа)',
              required: true,
              localized: true,
            },
            {
              type: 'row',
              fields: [
                {
                  name: 'type',
                  type: 'select',
                  label: 'Вид',
                  required: true,
                  options: [
                    { value: 'language', label: 'Език' },
                    { value: 'vocational', label: 'ЦПО професии' },
                    { value: 'vouchers', label: 'Ваучери' },
                    { value: 'teachers', label: 'Педагогически специалисти' },
                    { value: 'farmers', label: 'Земеделци' },
                    { value: 'computer', label: 'Компютърни курсове' },
                    { value: 'translations', label: 'Преводи' },
                  ],
                },
                {
                  name: 'language',
                  type: 'select',
                  label: 'Език',
                  options: languages.map((value) => ({ value, label: languageLabels[value] })),
                  admin: { condition: isLanguage },
                },
                {
                  name: 'audience',
                  type: 'select',
                  label: 'Аудитория',
                  options: [
                    { value: 'adults', label: 'Възрастни' },
                    { value: 'students', label: 'Ученици' },
                  ],
                  admin: { condition: isLanguage },
                },
              ],
            },
            {
              name: 'hero',
              type: 'group',
              // The tab says what it is.
              label: false,
              fields: [
                { name: 'kicker', type: 'text', label: 'Надзаглавие', localized: true },
                {
                  name: 'heading',
                  type: 'text',
                  label: 'Заглавие',
                  required: true,
                  localized: true,
                },
                {
                  name: 'highlight',
                  type: 'text',
                  label: 'Подчертана фраза',
                  localized: true,
                  validate: inHeading('heading'),
                  admin: { description: 'Част от заглавието, с пясъчен маркер.' },
                },
                {
                  name: 'highlightBreak',
                  type: 'checkbox',
                  label: 'Подчертаната фраза на нов ред',
                  defaultValue: true,
                  admin: { condition: (data) => !isLanguage(data) },
                },
                { name: 'lead', type: 'textarea', label: 'Текст', localized: true },
                {
                  name: 'ctas',
                  type: 'array',
                  label: 'Бутони',
                  maxRows: 2,
                  admin: {
                    description:
                      'Към страница или към секция на тази страница (котвата ѝ). На езиковите програми «Курсове: езици» води към предстоящите курсове на страницата, ако има такива.',
                  },
                  fields: [
                    {
                      type: 'row',
                      fields: [
                        {
                          name: 'label',
                          type: 'text',
                          label: 'Текст',
                          required: true,
                          localized: true,
                        },
                        {
                          name: 'destination',
                          type: 'select',
                          label: 'Води към',
                          options: destinationOptions,
                        },
                        {
                          name: 'anchor',
                          type: 'text',
                          label: 'Или към секция (котва)',
                          validate: (
                            value: string | null | undefined,
                            { siblingData }: { siblingData: { destination?: string | null } },
                          ) =>
                            value
                              ? anchorPattern.test(value) ||
                                'Само малки латински букви, цифри и тирета.'
                              : Boolean(siblingData.destination) || 'Изберете страница или котва.',
                        },
                      ],
                    },
                  ],
                },
                {
                  name: 'sticker',
                  type: 'select',
                  label: 'Стикер',
                  options: topicOptions,
                  admin: { condition: (data) => !isLanguage(data) },
                },
                {
                  name: 'countBubble',
                  type: 'group',
                  label: 'Балонче с число',
                  admin: {
                    description:
                      'Където страницата брои (програмите в списъка си, стикерите), числото се брои само. {брой} в текст на страницата (бутон, заглавие, абзац) показва същото число.',
                  },
                  fields: [
                    {
                      type: 'row',
                      fields: [
                        { name: 'value', type: 'text', label: 'Число' },
                        { name: 'label', type: 'text', label: 'Надпис', localized: true },
                      ],
                    },
                  ],
                },
              ],
            },
          ],
        },
        {
          label: 'Курсове',
          fields: [
            {
              name: 'upcoming',
              type: 'group',
              label: false,
              admin: {
                description:
                  'Всички курсове на програмата със състоянието им: на езиковите програми по езика и аудиторията, на ваучерите тези с ваучер, на другите от категорията. Без заглавие или без курсове секцията не се показва.',
              },
              fields: [
                {
                  type: 'row',
                  fields: [
                    { name: 'heading', type: 'text', label: 'Заглавие', localized: true },
                    {
                      name: 'linkLabel',
                      type: 'text',
                      label: 'Текст на връзката към всички',
                      localized: true,
                    },
                    {
                      // A general label goes to a general view (the user's rule, 02.11.2026).
                      name: 'linkScope',
                      type: 'select',
                      label: 'Връзката води към',
                      defaultValue: 'program',
                      options: [
                        { value: 'program', label: 'Курсовете на тази програма' },
                        { value: 'languages', label: 'Всички езикови курсове' },
                      ],
                    },
                  ],
                },
                {
                  // Under the heading (818:6264): «Обучение с ваучери по програма на …».
                  name: 'lead',
                  type: 'textarea',
                  label: 'Текст под заглавието',
                  localized: true,
                },
              ],
            },
          ],
        },
        {
          label: 'Тетрадката',
          admin: { condition: isLanguage },
          fields: [
            {
              name: 'notebook',
              type: 'group',
              label: false,
              fields: [
                { name: 'title', type: 'text', label: 'Заглавие (на ръка)', localized: true },
                {
                  name: 'highlight',
                  type: 'number',
                  label: 'Подчертана фраза (номер)',
                  min: 1,
                  max: 4,
                  validate: phraseNumber,
                  admin: { description: 'Коя фраза е с маркер; празно: без маркер.' },
                },
                {
                  name: 'phrases',
                  type: 'array',
                  label: 'Фрази',
                  maxRows: 4,
                  fields: [
                    {
                      type: 'row',
                      fields: [
                        { name: 'phrase', type: 'text', label: 'Фраза', required: true },
                        { name: 'translation', type: 'text', label: 'Превод', localized: true },
                      ],
                    },
                  ],
                },
                {
                  name: 'note',
                  type: 'group',
                  label: 'Бележка',
                  fields: [
                    { name: 'title', type: 'text', label: 'Заглавие', localized: true },
                    {
                      name: 'steps',
                      type: 'array',
                      label: 'Стъпки',
                      maxRows: 4,
                      fields: [
                        {
                          name: 'text',
                          type: 'text',
                          label: 'Текст',
                          required: true,
                          localized: true,
                        },
                      ],
                    },
                    { name: 'done', type: 'number', label: 'Отметнати', min: 0, max: 4 },
                  ],
                },
              ],
            },
          ],
        },
        {
          // The free entry-level test (Trello #81): a ticket under «Учебни системи и нива» and a
          // link under the price on the programme's course pages. Adults only: the students'
          // tests are PDFs.
          label: 'Тест за входно ниво',
          admin: { condition: (data) => isLanguage(data) && data?.audience === 'adults' },
          fields: [
            {
              name: 'levelTest',
              type: 'group',
              label: false,
              admin: {
                description:
                  'Безплатният тест в Google Формуляри. Без адрес на сайта не се показва нищо. Бутонът отваря формуляра в нов прозорец.',
              },
              fields: [
                {
                  name: 'formUrl',
                  type: 'text',
                  label: 'Адрес на формуляра',
                  validate: (value: string | null | undefined) =>
                    !value || isLevelTestUrl(value) || levelTestUrlError,
                  admin: { placeholder: 'https://docs.google.com/forms/…' },
                },
                {
                  type: 'row',
                  fields: [
                    {
                      name: 'levelFrom',
                      type: 'select',
                      label: 'Нива от',
                      options: [...cefrLevels],
                    },
                    {
                      name: 'levelTo',
                      type: 'select',
                      label: 'до',
                      options: [...cefrLevels],
                      validate: (
                        value: string | null | undefined,
                        { siblingData }: { siblingData: { levelFrom?: string | null } },
                      ) => checkLevelTestRange(siblingData.levelFrom, value),
                    },
                    {
                      name: 'questions',
                      type: 'number',
                      label: 'Брой въпроси',
                      defaultValue: 100,
                      min: 1,
                      max: 999,
                      admin: { step: 1 },
                    },
                  ],
                },
              ],
            },
          ],
        },
        {
          label: 'Секции',
          description:
            'Секциите се показват на страницата в този ред. Хванете ⠿, за да ги подредите.',
          fields: [
            {
              name: 'sections',
              type: 'blocks',
              label: false,
              labels: { singular: 'секция', plural: 'Секции' },
              // Rows start closed: each says what it holds (SectionRowLabel).
              admin: { initCollapsed: true },
              blocks: programBlocks,
            },
          ],
        },
        {
          label: 'Езици',
          admin: { condition: (data) => data?.type === 'translations' },
          fields: [
            // The translation agency's languages (a global until v0.5.0; docs/admin-redesign.md,
            // decision 7): they fill the language pair of «Изпратете документ» on the homepage, the
            // Translations page and the contact wizard; with none, the pair is hidden.
            {
              name: 'translationLanguages',
              type: 'array',
              label: 'Езици',
              labels: { singular: 'Език', plural: 'Езици' },
              admin: {
                description:
                  'Езиците, от и на които превеждате. Първият е избран в «от», вторият в «на».',
                components: { RowLabel: '@/components/admin/RowLabel#NameRowLabel' },
              },
              fields: [
                { name: 'name', type: 'text', label: 'Език', required: true, localized: true },
              ],
            },
          ],
        },
        {
          label: 'SEO и адрес',
          fields: [
            inForm(slugField()),
            inForm({
              name: 'legacyUrl',
              type: 'text',
              label: 'Стар адрес',
              admin: {
                readOnly: true,
                description: 'Страница, внесена от стария сайт (PR 21).',
              },
            }),
            inForm(metaField()),
          ],
        },
      ],
    },
  ],
}
