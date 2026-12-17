import type { CollectionBeforeDeleteHook, CollectionConfig } from 'payload'
import { isStaff, shownOrStaff } from '@/access'
import { availabilityField } from '@/fields/availability'
import { availabilityEndpoints } from '@/lib/set-availability'
import { inForm } from '@/fields/in-form'
import { slugField } from '@/fields/slug'
import { revalidateCollection } from '@/hooks/revalidate'
import { searchChanged, searchRemoved } from '@/lib/search-records'
import { courseRule } from '@/fields/course-rules'
import {
  cardTags,
  checkLevelRange,
  courseLevels,
  entryLevels,
  numberLevels,
} from '@/lib/course-levels'
import { courseAudiences, courseCategoryValues, courseFormats, courseTopics } from '@/lib/courses'
import { languages, routes } from '@/lib/routes'
import { metaField } from '@/fields/meta'
import { groupLegacyUrls, legacyRedirectHooks } from '@/hooks/legacy-redirect'
import { adminEditedAtField, markAdminEdit } from '@/hooks/admin-edits'
import { hasProfession } from '@/lib/professions'
import {
  formNumberField,
  isProfessionCourse,
  professionCourseBlock,
  professionCourseTab,
} from '@/fields/profession-course'

// docs/cms-schema.md § 3. A course is what the centre teaches; its dates belong to its groups
// (the user's model of 02.11.2026): zero or more records of the groups collection
// (src/collections/Groups.ts), each with a start and an optional end, schedule, format, office
// and seats; its prices are records of the prices collection (src/collections/Prices.ts). The
// state of a course comes from its groups (src/lib/course-state.ts). Never invent a course: an
// empty optional field hides its element.

const audienceLabels = { students: 'Ученици', adults: 'Възрастни', companies: 'Фирми' }

/** In the admin; the site's words are in messages/*.json (courses.cardTag). */
const cardTagLabels: Record<(typeof cardTags)[number], string> = {
  groupAndIndividual: 'Групово и индивидуално',
  validation: 'Валидиране',
  teacherProgrammes: '«N програми · 1–3 кредита» (N: програмите за учители)',
}

const isGrade = (option: string | { value: string }) =>
  (numberLevels as readonly string[]).includes(typeof option === 'string' ? option : option.value)
const formatLabels = { 'in-person': 'Присъствено', online: 'Онлайн' }
// The programme branches of the admin's menu (docs/admin-redesign.md, decision 4).
const categoryLabels = {
  languages: 'Езикови курсове',
  vocational: 'Професии (ЦПО)',
  teachers: 'Педагогически специалисти',
  farmers: 'Земеделски стопани',
  computer: 'Компютърни курсове',
}
const languageLabels = {
  english: 'Английски',
  german: 'Немски',
  french: 'Френски',
  spanish: 'Испански',
  italian: 'Италиански',
  bulgarian: 'Български',
  russian: 'Руски',
}
const topicLabels = {
  english: 'Английски (Биг Бен)',
  german: 'Немски (Бранденбургска врата)',
  french: 'Френски (Айфелова кула)',
  italian: 'Италиански (Пизанската кула)',
  spanish: 'Испански (Саграда Фамилия)',
  russian: 'Руски',
  bulgarian: 'Български за чужденци (Александър Невски)',
  'exam-prep': 'Подготовка за изпит (книги)',
  exams: 'Изпити (молив)',
  student: 'Ученици',
  teaching: 'Преподаване (глобус)',
  professional: 'Професионално обучение',
  corporate: 'Фирмено обучение (куфар)',
  computer: 'Компютри',
  farming: 'Земеделие',
  translation: 'Преводи (печат)',
  accounting: 'Оперативно счетоводство (сметачна машина)',
  customs: 'Митническо обслужване (контейнер)',
  banking: 'Банково, застрахователно и осигурително дело (сейф)',
  management: 'Мениджмънт и икономика (шахматен цар)',
  'small-business': 'Малък и среден бизнес (магазин)',
  office: 'Административни и офис дейности (класьори)',
  sales: 'Търговия и продажби (касов апарат)',
  marketing: 'Електронна търговия, маркетинг и реклама (мегафон)',
  'business-it': 'Икономическа информатика (компютър)',
  security: 'Сигурност (камера)',
  hotel: 'Хотелиерство (звънец)',
  cooking: 'Готварство (тенджера)',
  catering: 'Ресторантьорство и кетъринг (клош)',
  'tour-guide': 'Екскурзовод (карта и компас)',
  travel: 'Туристически пътувания (пътнически куфар)',
  animation: 'Туристическа анимация (плажна топка)',
  'plant-protection': 'Агроекология и растителна защита (лист)',
  floristry: 'Флористика и озеленяване (букет)',
  'real-estate': 'Недвижими имоти (ключове)',
  'hardware-and-networks': 'Компютри, периферия и мрежи (рутер)',
  'word-processing': 'Текстообработка (пишеща машина)',
  spreadsheets: 'Електронни таблици (сметало)',
  presentations: 'Презентации (диапроектор)',
  'internet-and-email': 'Интернет и e-mail (плик)',
  databases: 'Бази данни (картотека)',
  'web-and-graphic-design': 'Web и графичен дизайн (четки)',
  'specialised-software': 'Специализиран софтуер (дискети)',
  teachers: 'Учители (книги и ябълка)',
}

/** The sticker choice, also offered on the homepage program cards. */
export const topicOptions = courseTopics.map((value) => ({ value, label: topicLabels[value] }))

// The old site's addresses (the course's and its groups') redirect here while it's published.
const legacyRedirect = legacyRedirectHooks<{
  id: number
  slug?: string | null
  _status?: string | null
  legacyUrl?: string | null
}>(
  'courses',
  (doc) => (doc.slug ? routes.course(doc.slug) : null),
  (doc, req) => groupLegacyUrls(doc.id, req),
)

/** A course's prices and groups go with it (the groups' redirects too, through their hooks). */
const deleteGroups: CollectionBeforeDeleteHook = async ({ id, req }) => {
  await req.payload.delete({ collection: 'prices', where: { course: { equals: id } }, req })
  await req.payload.delete({ collection: 'groups', where: { course: { equals: id } }, req })
}

const formatOptions = courseFormats.map((value) => ({ value, label: formatLabels[value] }))

export const Courses: CollectionConfig = {
  slug: 'courses',
  labels: { singular: 'Курс', plural: 'Курсове' },
  admin: {
    hideAPIURL: true,
    useAsTitle: 'title',
    defaultColumns: ['title', 'category', 'audience', '_status'],
    // «Admin · 02 Езикови курсове · Курсове» (356:100) in place of Payload's list.
    components: {
      views: { list: { Component: '@/components/admin/lists/CoursesList#CoursesList' } },
    },
  },
  defaultSort: 'title',
  access: { read: shownOrStaff, create: isStaff, update: isStaff, delete: isStaff },
  versions: { drafts: true },
  endpoints: availabilityEndpoints('courses'),
  hooks: {
    beforeChange: [markAdminEdit],
    beforeDelete: [deleteGroups],
    afterChange: [revalidateCollection, searchChanged, legacyRedirect.afterChange],
    afterDelete: [revalidateCollection, searchRemoved, legacyRedirect.afterDelete],
  },
  fields: [
    adminEditedAtField,
    availabilityField,
    // The edit screen's tabs («Admin · 03 Курс», 367:880). They only lay the form out: the
    // fields are stored as before.
    {
      type: 'tabs',
      tabs: [
        {
          label: 'Съдържание',
          fields: [
            {
              name: 'title',
              type: 'text',
              label: 'Заглавие',
              required: true,
              localized: true,
              ...courseRule('title'),
            },
            // A profession's course (Trello #27): its title has no level to highlight.
            {
              name: 'highlight',
              type: 'text',
              label: 'Подчертана фраза в заглавието',
              localized: true,
              ...courseRule('highlight'),
              admin: {
                condition: isProfessionCourse,
                description:
                  'Част от заглавието, която страницата на курса подчертава с пясъчен маркер, например «растителната защита». Празно: без маркер.',
              },
            },
            {
              name: 'description',
              type: 'textarea',
              label: 'Кратко описание',
              localized: true,
              ...courseRule('description', 'textarea'),
              admin: { description: 'Под заглавието на страницата на курса.' },
            },
            {
              type: 'row',
              fields: [
                {
                  name: 'category',
                  type: 'select',
                  label: 'Програма',
                  required: true,
                  options: courseCategoryValues.map((value) => ({
                    value,
                    label: categoryLabels[value],
                  })),
                },
                {
                  name: 'language',
                  type: 'select',
                  label: 'Език',
                  options: languages.map((value) => ({ value, label: languageLabels[value] })),
                },
              ],
            },
            {
              name: 'topic',
              type: 'select',
              label: 'Стикер',
              required: true,
              options: topicOptions,
              admin: {
                description:
                  'Един стикер, едно значение: не ползвайте един стикер за различни неща.',
              },
            },
            {
              type: 'row',
              fields: [
                {
                  name: 'audience',
                  type: 'select',
                  label: 'Аудитория',
                  options: courseAudiences.map((value) => ({
                    value,
                    label: audienceLabels[value],
                  })),
                },
                {
                  name: 'audienceNote',
                  type: 'text',
                  label: 'Уточнение към аудиторията',
                  localized: true,
                  ...courseRule('audienceNote'),
                  admin: {
                    description:
                      'Например «11–12 клас». Показва се след аудиторията, затова без нея. До 30 знака.',
                  },
                },
              ],
            },
            {
              type: 'row',
              fields: [
                {
                  name: 'format',
                  type: 'select',
                  label: 'Формат',
                  options: formatOptions,
                  admin: { description: 'Обичайният формат; всяка група може да има свой.' },
                },
                {
                  // A choice (v0.89.0): «ВАЛИДИРАНЕ», typed, showed as it was. A new tag is added
                  // here, with its words in messages/*.json (courses.cardTag).
                  name: 'cardTag',
                  type: 'select',
                  label: 'Втори етикет на картата',
                  options: cardTags.map((value) => ({ value, label: cardTagLabels[value] })),
                  admin: {
                    description:
                      'Празно: «С ваучер» за курс с ваучер, иначе формата. Нужен е друг етикет? Пишете ни.',
                  },
                },
              ],
            },
            {
              type: 'row',
              fields: [
                {
                  // Choices (v0.89.0): the bubble said «ЗА ВСИЧКИ НИВА ОТ А1 ДО С1 вкл.».
                  name: 'levelFrom',
                  type: 'select',
                  label: 'Ниво: от',
                  options: [...courseLevels],
                  filterOptions: ({ options, siblingData }) =>
                    (siblingData as { levelUnit?: string })?.levelUnit === 'grade'
                      ? options.filter((option) => isGrade(option))
                      : options,
                  admin: { description: 'Празно: без балонче за ниво.' },
                },
                {
                  name: 'levelTo',
                  type: 'select',
                  label: 'до (по избор)',
                  options: [...courseLevels],
                  filterOptions: ({ options, siblingData }) =>
                    (siblingData as { levelUnit?: string })?.levelUnit === 'grade'
                      ? options.filter((option) => isGrade(option))
                      : options,
                  validate: (value: unknown, { siblingData }: { siblingData: unknown }) => {
                    const data = (siblingData ?? {}) as Record<string, string | null | undefined>
                    return checkLevelRange(data.levelFrom, value as string | null, data.levelUnit)
                  },
                  admin: { description: 'За диапазон: A1 до B1 е «A1–B1».' },
                },
                {
                  name: 'levelUnit',
                  type: 'select',
                  label: 'Под числото в балончето',
                  defaultValue: 'level',
                  options: [
                    { value: 'level', label: 'Ниво' },
                    { value: 'grade', label: 'Клас' },
                  ],
                  admin: {
                    description: 'Клас за подготовка за изпит по класове, например 11–12 за ДЗИ.',
                  },
                },
              ],
            },
            {
              name: 'duration',
              type: 'textarea',
              label: 'Хорариум',
              localized: true,
              ...courseRule('duration', 'textarea'),
              // A profession's course has its hours in «Учебна програма» (Trello #27); the old
              // text stays editable while there is one.
              admin: {
                condition: (data, siblingData) =>
                  !hasProfession(data?.category) || Boolean(siblingData?.duration),
              },
            },
            professionCourseBlock,
            {
              type: 'collapsible',
              label: 'Какво получавате',
              fields: [
                {
                  // A choice (v0.89.0): «А2» was typed with a Cyrillic А, and «Според
                  // предварителен тест» showed as «Да, Според предварителен тест или по-високо».
                  name: 'entryLevel',
                  type: 'select',
                  label: 'Входно ниво',
                  options: entryLevels.map((value) => ({
                    value,
                    label: value === 'placementTest' ? 'Според входния тест' : value,
                  })),
                  admin: {
                    description:
                      'Нивото, нужно за курса: при записване «Да, B1 или по-високо». Празно или «Според входния тест»: «Да».',
                  },
                },
                {
                  name: 'levelName',
                  type: 'text',
                  label: 'Ниво (пълно име)',
                  localized: true,
                  ...courseRule('levelName'),
                  admin: {
                    description: 'Например «B2 Upper-Intermediate». Празно: показва се нивото.',
                  },
                },
                {
                  type: 'row',
                  fields: [
                    { name: 'program', type: 'text', label: 'Програма', localized: true },
                    { name: 'document', type: 'text', label: 'Документ', localized: true },
                  ],
                },
                formNumberField,
                { name: 'included', type: 'text', label: 'Включено', localized: true },
              ],
            },
            {
              name: 'free',
              type: 'checkbox',
              label: 'Безплатно',
              admin: {
                description:
                  'Вместо цена показва «Безплатно», с бутон «Запитване» (например обученията по Стратегическия план).',
              },
            },
            {
              name: 'voucherEligible',
              type: 'checkbox',
              label: 'С ваучер от Агенцията по заетостта',
              admin: { description: 'На сайта курсът е и в «Обучение с ваучери».' },
            },
            {
              name: 'examPrep',
              type: 'checkbox',
              label: 'Подготовка за изпит',
              admin: { description: 'На сайта курсът е в «Изпити и сертификати».' },
            },
          ],
        },
        professionCourseTab,
        {
          label: 'Групи',
          description:
            'Всяка група има свои дати, дни, часове и място. Цените се въвеждат отделно, в «Цени».',
          fields: [
            // The groups' editor (367:890): each group a row named by its start date and days.
            {
              name: 'groupsEditor',
              type: 'ui',
              admin: {
                components: { Field: '@/components/admin/edit/GroupsEditor#GroupsEditor' },
              },
            },
            {
              name: 'groups',
              type: 'join',
              collection: 'groups',
              on: 'course',
              label: 'Групи',
              defaultSort: 'start',
              defaultLimit: 50,
              admin: {
                // Listed and edited by the groups' editor above.
                hidden: true,
                defaultColumns: ['title', 'start', 'end', 'seats', 'office'],
                description:
                  'Датите са на групите. Без група курсът е «Няма насрочена дата». Започнала група без край е «В ход», докато не ѝ се зададе край.',
              },
            },
          ],
        },
        {
          label: 'Цени',
          description:
            'Цените живеят отделно от курсовете: основна цена на курса и, по избор, цена на група.',
          fields: [
            {
              name: 'pricesSummary',
              type: 'ui',
              admin: {
                components: { Field: '@/components/admin/edit/PricesSummary#PricesSummary' },
              },
            },
            {
              name: 'prices',
              type: 'join',
              collection: 'prices',
              on: 'course',
              label: 'Цени',
              admin: {
                // Shown by the summary above; edited in «Цени».
                hidden: true,
                defaultColumns: ['price', 'group', 'regularPrice', 'label', 'note'],
                description:
                  'Основната цена на курса и цените на групите му. Без цена курсът показва «Попитайте».',
              },
            },
          ],
        },
        {
          label: 'SEO и адрес',
          fields: [
            inForm(slugField()),
            {
              name: 'originalTitle',
              type: 'text',
              label: 'Заглавие на стария сайт',
              localized: true,
              admin: {
                readOnly: true,
                description:
                  'Както е било на стария сайт, преди аудиторията и формата да минат в етикетите.',
              },
            },
            {
              name: 'legacyUrl',
              type: 'text',
              label: 'Стар адрес',
              admin: { description: 'От стария сайт, за пренасочването.' },
            },
            inForm(metaField()),
          ],
        },
      ],
    },
  ],
}
