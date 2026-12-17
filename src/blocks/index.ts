import type { Block, Field } from 'payload'
import { systemCardFields } from '@/fields/system-card'
import { topicOptions } from '@/collections/Courses'
import { destinationOptions, externalUrl } from '@/lib/destinations'
import {
  type SectionSlug,
  sectionGroups,
  sectionKinds,
  sectionThumbnail,
} from '@/lib/admin-sections'
import { inHeading } from '@/fields/highlight'

// Program page sections (docs/cms-schema.md § 3, Programs): each block is one component of
// page 03. Every block has its section heading; empty optional fields hide their element. A
// section with an anchor can be linked from the hero's buttons («Как да кандидатствате»).

export const anchorPattern = /^[a-z0-9]+(?:-[a-z0-9]+)*$/

export const anchorField: Field = {
  name: 'anchor',
  type: 'text',
  label: 'Котва',
  admin: {
    description:
      'По избор: адрес на секцията за бутоните в началото, например kak-da-kandidatstvate.',
  },
  validate: (value: string | null | undefined) =>
    !value || anchorPattern.test(value) || 'Само малки латински букви, цифри и тирета.',
}

const heading: Field[] = [
  anchorField,
  {
    type: 'row',
    fields: [
      { name: 'heading', type: 'text', label: 'Заглавие', localized: true },
      {
        name: 'highlight',
        type: 'text',
        label: 'Подчертана фраза',
        localized: true,
        validate: inHeading('heading'),
        admin: { description: 'Част от заглавието.' },
      },
    ],
  },
  { name: 'lead', type: 'textarea', label: 'Въвеждащ текст', localized: true },
]

const link = (name: string, label: string, more: Field[] = []): Field => ({
  name,
  type: 'group',
  label,
  fields: [
    {
      type: 'row',
      fields: [
        { name: 'label', type: 'text', label: 'Текст', localized: true },
        { name: 'destination', type: 'select', label: 'Води към', options: destinationOptions },
      ],
    },
    ...more,
  ],
})

// The button of the steps in a browser window may lead to another site (the Employment Agency's,
// Trello #56): the window's address bar shows that site's name.
const externalUrlField: Field = {
  name: 'url',
  type: 'text',
  label: 'Адрес на друг сайт (по избор)',
  admin: {
    description:
      'Само за изгледа «Прозорец»: бутонът отваря този адрес в нов раздел, вместо «Води към», а лентата на прозореца показва името на сайта. Започва с https://.',
  },
  validate: (value: string | null | undefined) =>
    !value || externalUrl(value) !== undefined || 'Пълен адрес, който започва с https://.',
}

const levelColumns = (defaultValue: 'one' | 'two'): Field => ({
  name: 'columns',
  type: 'select',
  label: 'Нивата в картите',
  defaultValue,
  options: [
    { value: 'two', label: 'В две колони' },
    { value: 'one', label: 'В една колона' },
  ],
})

const callout = (name: string, label: string, { external = false } = {}): Field => ({
  name,
  type: 'group',
  label,
  fields: [
    { name: 'heading', type: 'text', label: 'Заглавие', localized: true },
    {
      name: 'text',
      type: 'textarea',
      label: 'Текст',
      localized: true,
      admin: { description: 'Телефоните и имейлите в текста стават връзки.' },
    },
    link('cta', 'Бутон', external ? [externalUrlField] : []),
  ],
})

export const FeaturesBlock: Block = {
  slug: 'features',
  labels: { singular: 'Предимства', plural: 'Предимства' },
  fields: [
    ...heading,
    {
      name: 'items',
      type: 'array',
      label: 'Карти',
      fields: [
        { name: 'title', type: 'text', label: 'Заглавие', required: true, localized: true },
        { name: 'text', type: 'textarea', label: 'Текст', localized: true },
      ],
    },
    callout('callout', 'Покана под картите (по избор)'),
  ],
}

export const LevelsBlock: Block = {
  slug: 'levels',
  labels: { singular: 'Нива', plural: 'Нива' },
  fields: [
    ...heading,
    {
      name: 'items',
      type: 'array',
      label: 'Нива',
      fields: [
        {
          type: 'row',
          fields: [
            { name: 'level', type: 'text', label: 'Ниво', required: true },
            { name: 'title', type: 'text', label: 'Заглавие', localized: true },
          ],
        },
        { name: 'text', type: 'textarea', label: 'Текст', localized: true },
      ],
    },
  ],
}

export const StepsBlock: Block = {
  slug: 'steps',
  labels: { singular: 'Стъпки', plural: 'Стъпки' },
  fields: [
    ...heading,
    callout('callout', 'Покана над стъпките (по избор)', { external: true }),
    {
      name: 'items',
      type: 'array',
      label: 'Стъпки',
      fields: [
        { name: 'title', type: 'text', label: 'Заглавие', required: true, localized: true },
        { name: 'text', type: 'textarea', label: 'Текст', localized: true },
      ],
    },
    { name: 'note', type: 'textarea', label: 'Бележка под стъпките', localized: true },
    {
      // «Как да кандидатствате за безплатен ваучер» on the computer courses' page (909:1519): the
      // steps in a browser window, on paper. It was the navy band `band` until v0.63.0.
      name: 'layout',
      type: 'select',
      label: 'Изглед',
      defaultValue: 'list',
      options: [
        { value: 'list', label: 'Списък на хартия' },
        { value: 'window', label: 'Прозорец на хартия «Обучение с ваучери»' },
        // «Обучения за педагогически специалисти» (912:1690): the rows on a chalkboard, on paper.
        // It was the navy band `plainBand` until v0.65.0.
        { value: 'board', label: 'Черна дъска на хартия' },
      ],
      admin: {
        description:
          'В прозореца и на дъската поканата е текст под заглавието («Внимание! …»), а бутонът ѝ стои под него. Прозорецът има надписа «Обучение с ваучери» над заглавието; дъската е без него, а стъпките са изписани с тебешир (от две до пет реда).',
      },
    },
  ],
}

export const TextbookSystemsBlock: Block = {
  slug: 'textbookSystems',
  labels: { singular: 'Учебни системи', plural: 'Учебни системи' },
  fields: [
    ...heading,
    {
      name: 'systems',
      type: 'relationship',
      relationTo: 'textbook-systems',
      hasMany: true,
      label: 'Системи',
    },
    link('link', 'Връзка под картите'),
    levelColumns('two'),
  ],
}

export const SystemCardsBlock: Block = {
  slug: 'systemCards',
  labels: { singular: 'Карти с нива', plural: 'Карти с нива' },
  fields: [
    ...heading,
    {
      name: 'cards',
      type: 'array',
      label: 'Карти',
      admin: { description: 'Като учебните системи, но само за тази страница.' },
      fields: systemCardFields({ localizedName: true }),
    },
    link('link', 'Връзка под картите'),
    levelColumns('one'),
  ],
}

export const CertificatesBlock: Block = {
  slug: 'certificates',
  labels: { singular: 'Сертификати', plural: 'Сертификати' },
  admin: { group: 'Котва #sertifikati' },
  fields: [
    ...heading,
    {
      name: 'certificates',
      type: 'relationship',
      relationTo: 'certificates',
      hasMany: true,
      label: 'Сертификати',
    },
  ],
}

export const ProfessionsBlock: Block = {
  slug: 'professions',
  labels: { singular: 'Професии (ЦПО)', plural: 'Професии (ЦПО)' },
  admin: { group: 'Списъци от колекциите' },
  fields: [...heading],
}

export const ExamsBlock: Block = {
  slug: 'exams',
  labels: { singular: 'Изпити (ЦПО)', plural: 'Изпити (ЦПО)' },
  admin: { group: 'Списъци от колекциите' },
  fields: [...heading],
}

export const TeacherProgrammesBlock: Block = {
  slug: 'teacherProgrammes',
  labels: { singular: 'Програми за учители', plural: 'Програми за учители' },
  admin: { group: 'Списъци от колекциите' },
  fields: [...heading],
}

export const IndexCardsBlock: Block = {
  slug: 'indexCards',
  labels: { singular: 'Карти със списъци', plural: 'Карти със списъци' },
  fields: [
    ...heading,
    {
      name: 'cards',
      type: 'array',
      label: 'Карти',
      maxRows: 3,
      admin: { description: 'Номерираните редове се номерират подред през всички карти.' },
      fields: [
        {
          type: 'row',
          fields: [
            { name: 'title', type: 'text', label: 'Заглавие', required: true, localized: true },
            {
              name: 'marker',
              type: 'select',
              label: 'Редове',
              defaultValue: 'number',
              options: [
                { value: 'number', label: 'Номерирани' },
                { value: 'check', label: 'С отметка' },
              ],
            },
          ],
        },
        {
          type: 'row',
          fields: [
            {
              name: 'count',
              type: 'select',
              label: 'Брой редове',
              defaultValue: 'chip',
              options: [
                { value: 'chip', label: 'На етикет до заглавието' },
                { value: 'bubble', label: 'В тъмно балонче' },
                { value: 'none', label: 'Без брой' },
              ],
            },
            {
              name: 'countLabel',
              type: 'text',
              label: 'Надпис в балончето',
              localized: true,
              admin: {
                condition: (_, siblingData) => siblingData?.count === 'bubble',
                description: 'Например «предмета» или «условия».',
              },
            },
          ],
        },
        {
          name: 'rows',
          type: 'array',
          label: 'Редове',
          maxRows: 10,
          fields: [{ name: 'text', type: 'text', label: 'Текст', required: true, localized: true }],
        },
      ],
    },
    {
      name: 'checklist',
      type: 'group',
      label: 'Тъмен списък за отметки (по избор)',
      admin: { description: 'Например документите, които се носят преди старта.' },
      fields: [
        { name: 'title', type: 'text', label: 'Заглавие', localized: true },
        {
          name: 'items',
          type: 'array',
          label: 'Редове',
          fields: [{ name: 'text', type: 'text', label: 'Текст', required: true, localized: true }],
        },
      ],
    },
  ],
}

export const ProjectsBlock: Block = {
  slug: 'projects',
  labels: { singular: 'Проекти', plural: 'Проекти' },
  admin: { group: 'Списъци от колекциите' },
  fields: [
    ...heading,
    {
      name: 'projects',
      type: 'relationship',
      relationTo: 'funded-projects',
      hasMany: true,
      label: 'Проекти',
      admin: { description: 'Заглавието вляво, картите на проектите вдясно.' },
    },
  ],
}

export const SendDocumentBlock: Block = {
  slug: 'sendDocument',
  labels: { singular: 'Изпратете документ', plural: 'Изпратете документ' },
  admin: { group: 'Преводи' },
  fields: [
    anchorField,
    { name: 'heading', type: 'text', label: 'Заглавие', required: true, localized: true },
    { name: 'lead', type: 'textarea', label: 'Въвеждащ текст', localized: true },
    {
      name: 'steps',
      type: 'array',
      label: 'Стъпки',
      maxRows: 3,
      fields: [{ name: 'text', type: 'text', label: 'Текст', required: true, localized: true }],
    },
    {
      type: 'row',
      fields: [
        { name: 'buttonLabel', type: 'text', label: 'Текст на бутона', localized: true },
        {
          name: 'dropzoneArt',
          type: 'select',
          label: 'Стикер в полето за файла',
          defaultValue: 'always',
          options: [
            { value: 'always', label: 'Винаги' },
            { value: 'mobile', label: 'Само на телефон' },
          ],
        },
      ],
    },
  ],
}

export const PriceFactorsBlock: Block = {
  slug: 'priceFactors',
  labels: { singular: 'Цена', plural: 'Цена' },
  admin: { group: 'Преводи' },
  fields: [
    ...heading,
    {
      name: 'items',
      type: 'array',
      label: 'От какво зависи цената',
      fields: [
        { name: 'title', type: 'text', label: 'Заглавие', required: true, localized: true },
        { name: 'text', type: 'text', label: 'Текст', localized: true },
      ],
    },
  ],
}

export const FaqColumnsBlock: Block = {
  slug: 'faqColumns',
  labels: { singular: 'Въпроси в две колони', plural: 'Въпроси в две колони' },
  fields: [
    {
      name: 'columns',
      type: 'array',
      label: 'Колони',
      minRows: 1,
      maxRows: 2,
      fields: [
        {
          type: 'row',
          fields: [
            anchorField,
            { name: 'heading', type: 'text', label: 'Заглавие', required: true, localized: true },
          ],
        },
        {
          name: 'items',
          type: 'array',
          label: 'Въпроси',
          fields: [
            { name: 'question', type: 'text', label: 'Въпрос', required: true, localized: true },
            { name: 'answer', type: 'richText', label: 'Отговор', required: true, localized: true },
          ],
        },
        { name: 'note', type: 'textarea', label: 'Бележка под въпросите', localized: true },
      ],
    },
  ],
}

export const LocationsBlock: Block = {
  slug: 'locations',
  labels: { singular: 'Офисите на картата', plural: 'Офисите на картата' },
  admin: { group: 'Списъци от колекциите' },
  // The location cards of the Contact global, under this heading.
  fields: [...heading],
}

export const FaqBlock: Block = {
  slug: 'faq',
  labels: { singular: 'Въпроси', plural: 'Въпроси' },
  fields: [
    ...heading,
    {
      name: 'items',
      type: 'array',
      label: 'Въпроси',
      fields: [
        { name: 'question', type: 'text', label: 'Въпрос', required: true, localized: true },
        { name: 'answer', type: 'richText', label: 'Отговор', required: true, localized: true },
      ],
    },
  ],
}

export const FiguresBlock: Block = {
  slug: 'figures',
  labels: { singular: 'Числа', plural: 'Числа' },
  fields: [
    ...heading,
    {
      name: 'items',
      type: 'array',
      label: 'Числа',
      admin: { description: 'Само официални числа.' },
      fields: [
        {
          type: 'row',
          fields: [
            { name: 'figure', type: 'text', label: 'Число', required: true },
            { name: 'label', type: 'text', label: 'Надпис', required: true, localized: true },
          ],
        },
      ],
    },
    { name: 'note', type: 'textarea', label: 'Бележка под числата', localized: true },
  ],
}

export const CalloutBlock: Block = {
  slug: 'callout',
  labels: { singular: 'Покана', plural: 'Покани' },
  fields: [
    {
      name: 'layout',
      type: 'select',
      label: 'Подредба',
      defaultValue: 'row',
      options: [
        { value: 'row', label: 'В ред' },
        { value: 'stack', label: 'Една под друга' },
      ],
    },
    { name: 'heading', type: 'text', label: 'Заглавие', required: true, localized: true },
    {
      name: 'text',
      type: 'textarea',
      label: 'Текст',
      localized: true,
      admin: { description: 'Телефоните и имейлите в текста стават връзки.' },
    },
    link('cta', 'Бутон'),
  ],
}

export const RichTextBlock: Block = {
  slug: 'richText',
  labels: { singular: 'Текст', plural: 'Текстове' },
  fields: [
    ...heading,
    { name: 'body', type: 'richText', label: 'Текст', localized: true },
    {
      // The profession page's notebook (592:409), alone and centred (818:6341).
      name: 'layout',
      type: 'select',
      label: 'Изглед',
      defaultValue: 'text',
      options: [
        { value: 'text', label: 'Текст' },
        { value: 'notebook', label: 'Лист от тетрадка' },
      ],
      admin: {
        description:
          'На листа: заглавие 2 с маркер на последната дума, списък с отметки, цитатът е бележка на ръка. Стикерът в ъгъла е този на програмата.',
      },
    },
    {
      // «Педагогически специалисти» (827:6621): the globe is the hero's, the books the notebook's.
      name: 'sticker',
      type: 'select',
      label: 'Стикер в ъгъла на листа',
      options: topicOptions,
      admin: {
        condition: (_, siblingData) => siblingData?.layout === 'notebook',
        description:
          'Празно: стикерът на програмата. Един стикер, едно значение: друг стикер тук значи нещо различно от този горе.',
      },
    },
  ],
}

export const StickersBlock: Block = {
  slug: 'stickers',
  labels: { singular: 'Стикери', plural: 'Стикери' },
  fields: [
    ...heading,
    {
      name: 'items',
      type: 'array',
      label: 'Стикери',
      admin: {
        description:
          'Номерират се подред. Един стикер, едно значение. Секцията засега не се показва на страницата (10.12.2026); балонът в началото брои стикерите ѝ.',
      },
      fields: [
        {
          type: 'row',
          fields: [
            { name: 'title', type: 'text', label: 'Надпис', required: true, localized: true },
            {
              name: 'sticker',
              type: 'select',
              label: 'Стикер',
              required: true,
              options: topicOptions,
            },
          ],
        },
      ],
    },
  ],
}

// A programme's sections, as «Добави секция» lists them (Figma 373:1726): each kind with its
// Bulgarian name, its group and its type icon, and a row that says what the section holds
// (src/lib/admin-sections.ts). The block's own name field isn't shown: the row names itself.
const asSection = (block: Block): Block => {
  const kind = sectionKinds[block.slug as SectionSlug]
  return {
    ...block,
    labels: { singular: kind.name, plural: kind.name },
    admin: {
      ...block.admin,
      group: sectionGroups[kind.group],
      disableBlockName: true,
      images: { thumbnail: { url: sectionThumbnail(kind.icon), alt: kind.hint } },
      components: { Label: '@/components/admin/edit/SectionRowLabel#SectionRowLabel' },
    },
  }
}

export const programBlocks = [
  // Съдържание
  FeaturesBlock,
  StepsBlock,
  FiguresBlock,
  FaqBlock,
  FaqColumnsBlock,
  IndexCardsBlock,
  LevelsBlock,
  CalloutBlock,
  RichTextBlock,
  // Курсове и програми
  TextbookSystemsBlock,
  SystemCardsBlock,
  CertificatesBlock,
  TeacherProgrammesBlock,
  ProfessionsBlock,
  ExamsBlock,
  PriceFactorsBlock,
  StickersBlock,
  // Контакт и проекти
  LocationsBlock,
  SendDocumentBlock,
  ProjectsBlock,
].map(asSection)
