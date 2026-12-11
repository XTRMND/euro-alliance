'use client'

import { useRouter } from 'next/navigation'
import type { DefaultCellComponentProps } from 'payload'
import { isSwitchable } from '@/lib/availability'
import { AvailabilityControl } from './AvailabilityControl'

// «Провежда се» as a column of Payload's own list (the professions, Trello #28; the programmes
// for teachers, Trello #61): the switch in
// the row, one click to show again, the dialog to hide.

export function AvailabilityCell({ cellData, rowData, collectionSlug }: DefaultCellComponentProps) {
  const router = useRouter()
  const row = rowData as { id: number | string; name?: string; title?: string }
  return (
    <AvailabilityControl
      collection={isSwitchable(collectionSlug) ? collectionSlug : 'courses'}
      id={row.id}
      value={cellData as string | null}
      title={row.name ?? row.title ?? ''}
      onChange={() => router.refresh()}
    />
  )
}
