import type {
  Access,
  CollectionBeforeChangeHook,
  CollectionBeforeDeleteHook,
  CollectionConfig,
  Validate,
  Where,
} from 'payload'
import { text } from 'payload/shared'
import { isStaff } from '@/access'
import { adminEditedAtField, markAdminEdit } from '@/hooks/admin-edits'
import { legacyGroupRedirect } from '@/hooks/legacy-redirect'
import { revalidateCollection, revalidateCourses } from '@/hooks/revalidate'
import { courseFormats } from '@/lib/courses'
import { formatDateLong } from '@/lib/format'
import {
  type ScheduleRow,
  adminScheduleWords,
  checkRow,
  isTime,
  scheduleText,
  weekdays,
} from '@/lib/group-schedule'

// docs/admin-redesign.md, decision 5: a course's dates are its groups, each its own record (they
// were an array on the course until v0.3.0). A group has a start and an optional end, a schedule,
// a format, an office and seats (its price is a record of the prices collection); the state of a
// course comes from its groups
// (src/lib/course-state.ts). The course edit screen lists them in its «Групи» tab (a join field).

const formatLabels = { 'in-person': 'Присъствено', online: 'Онлайн' }
const dayOnly = { date: { pickerAppearance: 'dayOnly' as const, displayFormat: 'dd.MM.yyyy' } }

/**
 * The site reads the groups of published courses that are running only (a course switched off
 * with «Скрий» shows none, Trello #28); staff see them all.
 */
const ofShownCourses: Where = {
  and: [
    { 'course._status': { equals: 'published' } },
    { 'course.availability': { equals: 'running' } },
  ],
}
const groupsOfPublishedOrStaff: Access = ({ req }) => (req.user ? true : ofShownCourses)

/**
 * The group's name in the admin, wherever it's listed or picked: its start date and timetable, then its
 * name when it has one («4 октомври 2026 · събота · Съботни групи», as in Figma 367:664: two groups of a course can share a
 * start and days). Never «Item 01».
 */
export function groupTitle(group: {
  start?: string | null
  schedule?: ScheduleRow[] | null
  name?: string | null
}): string {
  return [
    group.start ? formatDateLong(group.start) : null,
    scheduleText(group.schedule, adminScheduleWords),
    group.name,
  ]
    .filter(Boolean)
    .join(' · ')
}

const weekdayLabels = {
  mon: 'Понеделник',
  tue: 'Вторник',
  wed: 'Сряда',
  thu: 'Четвъртък',
  fri: 'Петък',
  sat: 'Събота',
  sun: 'Неделя',
}

/** «18:00», then Payload's own check (src/fields/text-limits.ts calls this in its place). */
const time: Validate = (value, options) =>
  !value || isTime(String(value)) ? (text as Validate)(value, options) : 'Часът е във вида 18:00.'

const setTitle: CollectionBeforeChangeHook = ({ data, originalDoc }) => ({
  ...data,
  title: groupTitle({ ...originalDoc, ...data }),
})

/** A group's own price goes with it. */
const deletePrice: CollectionBeforeDeleteHook = async ({ id, req }) => {
  await req.payload.delete({ collection: 'prices', where: { group: { equals: id } }, req })
}

export const Groups: CollectionConfig = {
  slug: 'groups',
  labels: { singular: 'Група', plural: 'Групи' },
  admin: {
    hideAPIURL: true,
    useAsTitle: 'title',
    defaultColumns: ['title', 'course', 'start', 'end', 'seats'],
    description:
      'Датите на курса. Без група курсът е «Няма насрочена дата». Започнала група без край е «В ход», докато не ѝ се зададе край.',
  },
  defaultSort: 'start',
  access: { read: groupsOfPublishedOrStaff, create: isStaff, update: isStaff, delete: isStaff },
  hooks: {
    beforeChange: [markAdminEdit, setTitle],
    beforeDelete: [deletePrice],
    afterChange: [revalidateCollection, revalidateCourses, legacyGroupRedirect.afterChange],
    afterDelete: [revalidateCollection, revalidateCourses, legacyGroupRedirect.afterDelete],
  },
  fields: [
    adminEditedAtField,
    {
      name: 'title',
      type: 'text',
      label: 'Група',
      localized: true,
      admin: { hidden: true },
    },
    {
      name: 'course',
      type: 'relationship',
      relationTo: 'courses',
      label: 'Курс',
      required: true,
      index: true,
    },
    {
      name: 'name',
      type: 'text',
      label: 'Име на групата',
      localized: true,
      admin: { description: 'По желание, например «Съботни групи».' },
    },
    {
      type: 'row',
      fields: [
        { name: 'start', type: 'date', label: 'Начало', required: true, admin: dayOnly },
        { name: 'end', type: 'date', label: 'Край', admin: dayOnly },
        { name: 'seats', type: 'number', label: 'Свободни места', min: 0 },
      ],
    },
    {
      // Choices, not text (v0.91.0): the days, from, to and the class hours a day. A group that
      // meets on one of two timetables («пн и ср или вт и чт») has two rows.
      name: 'schedule',
      type: 'array',
      label: 'Разписание',
      labels: { singular: 'Разписание', plural: 'Разписания' },
      admin: {
        description:
          'Един ред за всяко разписание. Група с два варианта, например «пн и ср или вт и чт», има два реда.',
      },
      validate: (rows: unknown) => {
        for (const row of (rows ?? []) as ScheduleRow[]) {
          const check = checkRow(row)
          if (check !== true) return check
        }
        return true
      },
      fields: [
        {
          name: 'days',
          type: 'select',
          hasMany: true,
          label: 'Учебни дни',
          required: true,
          options: weekdays.map((value) => ({ value, label: weekdayLabels[value] })),
        },
        {
          type: 'row',
          fields: [
            { name: 'from', type: 'text', label: 'От', validate: time },
            { name: 'to', type: 'text', label: 'До', validate: time },
            {
              name: 'academicHours',
              type: 'number',
              label: 'Учебни часа на ден',
              min: 1,
              max: 12,
              admin: { step: 1 },
            },
          ],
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
          options: courseFormats.map((value) => ({ value, label: formatLabels[value] })),
        },
        { name: 'office', type: 'relationship', relationTo: 'offices', label: 'Офис' },
      ],
    },
    {
      name: 'legacyUrl',
      type: 'text',
      label: 'Стар адрес',
      admin: {
        readOnly: true,
        position: 'sidebar',
        description: 'От стария сайт: пренасочва към страницата на курса.',
      },
    },
  ],
}
