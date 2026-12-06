import type { Condition, Field, PayloadRequest, Tab } from 'payload'
import {
  courseScopes,
  degreeOptions,
  degreeRow,
  hasProfession,
  scopeOptions,
} from '@/lib/professions'

// A course's profession (Trello #27, docs/cms-schema.md § 3): the courses of the ЦПО and the
// farmers belong to a profession and one of its degrees, and take the whole profession
// («Свидетелство», after a state exam) or a part of it («Удостоверение»). The fields show only
// for those programmes; a language course never sees them.

type CourseData = {
  category?: string | null
  profession?: number | string | { id: number | string } | null
  degree?: string | null
  scope?: string | null
  originalTitle?: string | null
}

export const isProfessionCourse: Condition = (data) => hasProfession((data as CourseData)?.category)

const professionId = (data: CourseData) => {
  const value = data.profession
  return value && typeof value === 'object' ? value.id : (value ?? null)
}

/** The profession's degree rows, as stored (drafts included: the editor sees their own). */
async function professionDegreeRows(req: PayloadRequest, id: number | string) {
  try {
    const profession = await req.payload.findByID({
      collection: 'professions',
      id,
      depth: 0,
      draft: true,
      select: { degrees: true },
      req,
    })
    return profession.degrees ?? []
  } catch {
    return []
  }
}

// A course brought from the old site (it has its old title) may stay without a profession until
// it's merged into its profession's page (Trello #27, part 2); every other course of these
// programmes needs one, and with it a degree and a scope.
const needsProfession = (data: CourseData) =>
  hasProfession(data.category) && (!data.originalTitle || Boolean(professionId(data)))

/** The «Професия» block of the course's «Съдържание», before «Какво получавате». */
export const professionCourseBlock: Field = {
  type: 'collapsible',
  label: 'Професия',
  admin: {
    condition: isProfessionCourse,
    description: 'Курсът е по една професия и една нейна степен.',
  },
  fields: [
    {
      name: 'profession',
      type: 'relationship',
      relationTo: 'professions',
      label: 'Професия',
      admin: { description: 'Професиите са в «Професии (ЦПО)», с техните степени.' },
      validate: (value: unknown, { data }: { data: Partial<CourseData> }) =>
        Boolean(value) || !needsProfession(data as CourseData) || 'Изберете професията.',
    },
    {
      name: 'scope',
      type: 'select',
      label: 'Обхват',
      options: scopeOptions.map(({ value, label }) => ({ value, label })),
      admin: {
        components: { Field: '@/components/admin/edit/ScopeField#ScopeField' },
        description: 'Изборът попълва «Документ» в «Какво получавате»; после може да се промени.',
      },
      validate: (value: unknown, { data }: { data: Partial<CourseData> }) =>
        (courseScopes as readonly unknown[]).includes(value) ||
        !needsProfession(data as CourseData) ||
        'Изберете цяла професия или част от нея.',
    },
    {
      name: 'degree',
      type: 'select',
      label: 'Степен',
      options: degreeOptions,
      admin: {
        components: { Field: '@/components/admin/edit/DegreeField#DegreeField' },
        description: 'Само степените на професията. Ако е една, се избира сама.',
      },
      validate: async (
        value: unknown,
        { data, req }: { data: Partial<CourseData>; req: PayloadRequest },
      ) => {
        const course = data as CourseData
        const id = professionId(course)
        if (!value) return !needsProfession(course) || 'Изберете степента.'
        if (!id) return true
        const rows = await professionDegreeRows(req, id)
        return Boolean(degreeRow(rows, String(value))) || 'Професията няма тази степен.'
      },
    },
    {
      name: 'fundedProject',
      type: 'relationship',
      relationTo: 'funded-projects',
      label: 'Финансиращ проект',
      admin: {
        description:
          'По избор: на страницата на курса се показва финансирането (текст, сума, логата).',
      },
    },
  ],
}

/** «Образец» beside «Документ», for the profession courses («образец 3-37 на МОН»). */
export const formNumberField: Field = {
  name: 'formNumber',
  type: 'text',
  label: 'Образец',
  admin: {
    condition: isProfessionCourse,
    description: 'Номерът на образеца на МОН, например «3-37». Празно: без образец.',
  },
}

/** The course's own programme: hours, subjects and the long text («Учебна програма»). */
export const professionCourseTab: Tab = {
  label: 'Учебна програма',
  description: 'Часовете, предметите и подробното описание на курса.',
  admin: { condition: isProfessionCourse },
  fields: [
    {
      name: 'hours',
      type: 'group',
      label: 'Хорариум',
      fields: [
        {
          type: 'row',
          fields: [
            {
              name: 'total',
              type: 'number',
              label: 'Общо учебни часове',
              min: 1,
              validate: async (
                value: unknown,
                { data, req }: { data: Partial<CourseData>; req: PayloadRequest },
              ) => {
                const course = data as CourseData
                const id = professionId(course)
                if (typeof value !== 'number' || course.scope !== 'whole' || !id) return true
                const row = degreeRow(await professionDegreeRows(req, id), course.degree)
                if (!row?.fullHours || value >= row.fullHours) return true
                return `Цялата професия в ${course.degree} степен е ${row.fullHours} ч.: курсът за цялата професия не може да е по-кратък.`
              },
            },
            { name: 'theory', type: 'number', label: 'Теория', min: 0 },
            { name: 'practice', type: 'number', label: 'Практика', min: 0 },
            { name: 'days', type: 'number', label: 'Учебни дни', min: 1 },
          ],
        },
      ],
    },
    {
      name: 'hoursCheck',
      type: 'ui',
      admin: { components: { Field: '@/components/admin/edit/HoursCheck#HoursCheck' } },
    },
    {
      name: 'subjects',
      type: 'array',
      label: 'Учебни предмети',
      labels: { singular: 'предмет', plural: 'Предмети' },
      admin: {
        description:
          'Конспектът, в реда на програмата. Часовете на предмет са по избор; ако ги има, сборът им трябва да е общият хорариум.',
      },
      fields: [
        {
          type: 'row',
          fields: [
            { name: 'name', type: 'text', label: 'Предмет', required: true, localized: true },
            { name: 'hours', type: 'number', label: 'Часове', min: 1 },
          ],
        },
      ],
    },
    {
      name: 'longText',
      type: 'richText',
      label: 'За курса',
      localized: true,
      admin: {
        description:
          'Подробното описание: заглавия, абзаци, списъци, връзки. Цитатът се показва като ръкописна бележка.',
      },
    },
  ],
}
