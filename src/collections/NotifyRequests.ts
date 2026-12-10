import type { CollectionConfig, FieldAccess } from 'payload'
import { isAdmin, isStaff } from '@/access'
import { notifyStatuses, notifyStatusLabels } from '@/lib/notify'

// «Уведоми ме» (Trello #55): the e-mails left to hear about a course's or a programme's next
// group. Only the form's server action creates a row (`create` is closed to every API, staff
// included); staff read the list and mark a row «Уведомен»; what the visitor left can't be
// edited. One row per address and target. Nothing is e-mailed by the site: the office writes to
// the list by hand. Kept a year, or until marked notified (src/jobs/retention.ts).

const visitorData: FieldAccess = () => false
const readOnly = { readOnly: true }

export const NotifyRequests: CollectionConfig = {
  slug: 'notify-requests',
  labels: { singular: 'Заявка за известие', plural: 'Чакащи известие' },
  admin: {
    hideAPIURL: true,
    useAsTitle: 'email',
    defaultColumns: ['createdAt', 'email', 'course', 'program', 'status'],
    listSearchableFields: ['email'],
    description:
      'Имейли, оставени от «Уведоми ме» на страниците. Сайтът не изпраща нищо сам: пишете им на ръка и отбележете «Уведомен». Пазят се 1 година или докато бъдат отбелязани.',
    components: {
      beforeListTable: ['@/components/admin/lists/NotifyCounts#NotifyCounts'],
    },
  },
  defaultSort: '-createdAt',
  access: { read: isStaff, create: () => false, update: isStaff, delete: isAdmin },
  // One row per address and target, whatever the code above it does.
  indexes: [{ fields: ['email', 'targetKey'], unique: true }],
  fields: [
    {
      type: 'row',
      fields: [
        {
          name: 'status',
          type: 'select',
          label: 'Статус',
          required: true,
          defaultValue: 'waiting',
          options: notifyStatuses.map((value) => ({ value, label: notifyStatusLabels[value] })),
        },
        {
          name: 'email',
          type: 'email',
          label: 'Имейл',
          required: true,
          access: { update: visitorData },
          admin: readOnly,
        },
      ],
    },
    {
      type: 'row',
      fields: [
        {
          name: 'course',
          type: 'relationship',
          relationTo: 'courses',
          label: 'Курс',
          access: { update: visitorData },
          admin: readOnly,
        },
        {
          name: 'program',
          type: 'relationship',
          relationTo: 'programs',
          label: 'Програма',
          access: { update: visitorData },
          admin: readOnly,
        },
      ],
    },
    {
      // «course:12» or «program:5»: the half of the unique pair that is never empty.
      name: 'targetKey',
      type: 'text',
      required: true,
      index: true,
      access: { update: visitorData },
      admin: { hidden: true },
    },
    {
      type: 'row',
      fields: [
        {
          name: 'consentAt',
          type: 'date',
          label: 'Съгласие, дадено на',
          required: true,
          access: { update: visitorData },
          admin: { ...readOnly, date: { pickerAppearance: 'dayAndTime' } },
        },
        {
          name: 'consentVersion',
          type: 'text',
          label: 'Текст на съгласието (версия)',
          required: true,
          access: { update: visitorData },
          admin: readOnly,
        },
      ],
    },
  ],
}
