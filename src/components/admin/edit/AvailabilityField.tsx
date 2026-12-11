'use client'

import { useDocumentInfo, useField, useFormFields } from '@payloadcms/ui'
import { AvailabilityControl } from '@/components/admin/availability/AvailabilityControl'
import { isSwitchable } from '@/lib/availability'
import styles from '@/components/admin/availability/availability.module.css'

// «Провежда се» in the sidebar of a course or a profession (Trello #28). The choice is saved at
// once, apart from the form's own «Запази» / «Публикувай»; the form takes the new value without
// counting it as an unsaved change.

export function AvailabilityField({ path }: { path: string }) {
  const { id, collectionSlug } = useDocumentInfo()
  const { value, setValue } = useField<string>({ path })
  const title = useFormFields(([fields]) => fields.title?.value ?? fields.name?.value)
  const collection = isSwitchable(collectionSlug) ? collectionSlug : 'courses'
  const own = collection === 'programs' || collection === 'teacher-programmes'

  return (
    <div className={styles.field}>
      <span className={styles.label}>{own ? 'На сайта' : 'Провежда се'}</span>
      {id ? (
        <AvailabilityControl
          collection={collection}
          id={id}
          value={value}
          title={typeof title === 'string' && title ? title : ''}
          onChange={(next) => setValue(next, true)}
        />
      ) : (
        <p className={styles.hint}>Запазете, за да можете да скриете.</p>
      )}
    </div>
  )
}
