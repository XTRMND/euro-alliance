'use client'

import { useDocumentInfo } from '@payloadcms/ui'
import { useEffect, useState } from 'react'
import type { MediaUse } from '@/lib/media/usage'
import styles from './media-usage.module.css'

// At the top of a file's form, which opens from the photo or logo field that uses it: where else
// the file is. Used in more than one place, its file can't change here (src/hooks/shared-media.ts),
// and the notice says what to do instead, before anyone tries.

export function MediaUsage() {
  const { id } = useDocumentInfo()
  const [uses, setUses] = useState<MediaUse[] | null>(null)

  useEffect(() => {
    if (!id) return
    let live = true
    fetch(`/api/media/${id}/usage`, { credentials: 'same-origin' })
      .then((response) => (response.ok ? response.json() : null))
      .then((body: { uses?: MediaUse[] } | null) => live && setUses(body?.uses ?? null))
      .catch(() => live && setUses(null))
    return () => {
      live = false
    }
  }, [id])

  if (!uses?.length) return null
  const shared = uses.length > 1

  return (
    <div className={shared ? `${styles.notice} ${styles.shared}` : styles.notice} role="note">
      <p className={styles.title}>
        {shared ? `Този файл се използва на ${uses.length} места:` : 'Използва се в:'}
      </p>
      <ul className={styles.list}>
        {uses.map((use) => (
          <li key={use.href}>
            <a href={use.href} target="_blank" rel="noreferrer">
              {use.title === use.label ? use.label : `${use.label} «${use.title}»`}
            </a>
          </li>
        ))}
      </ul>
      {shared && (
        <p className={styles.text}>
          Файлът не може да се смени оттук: картинката щеше да се смени навсякъде. За да сложите
          друг файл само на едно място, затворете прозореца, махнете файла от полето там с «×» и
          качете новия. Текстът и видът могат да се променят: описват същата картинка.
        </p>
      )}
    </div>
  )
}
