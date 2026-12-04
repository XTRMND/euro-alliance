import type { Field } from 'payload'
import { availabilities, availabilityLabels } from '@/lib/availability'

/**
 * «Провежда се» (Trello #28), in the sidebar of courses and professions. Its control is
 * `AvailabilityField`: «Скрий…» opens a dialog with the two ways of switching off and applies the
 * choice at once through `/api/<collection>/<id>/availability`, whatever else the form holds.
 */
export const availabilityField: Field = {
  name: 'availability',
  type: 'select',
  label: 'Провежда се',
  // Not `required`: a record saved before the switch, or without it, is running (availabilityOf).
  defaultValue: 'running',
  index: true,
  options: availabilities.map((value) => ({ value, label: availabilityLabels[value] })),
  admin: {
    position: 'sidebar',
    components: {
      Field: '@/components/admin/edit/AvailabilityField#AvailabilityField',
      Cell: '@/components/admin/availability/AvailabilityCell#AvailabilityCell',
    },
  },
}
