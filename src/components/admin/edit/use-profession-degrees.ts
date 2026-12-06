'use client'

import { useConfig } from '@payloadcms/ui'
import { useEffect, useState } from 'react'

export type ProfessionDegreeRow = { degree?: string | null; fullHours?: number | null }

/** The chosen profession's degree rows (its draft, as the editor sees it), or null without one. */
export function useProfessionDegrees(professionValue: unknown): ProfessionDegreeRow[] | null {
  const { config } = useConfig()
  const id =
    professionValue && typeof professionValue === 'object'
      ? ((professionValue as { id?: unknown; value?: unknown }).id ??
        (professionValue as { value?: unknown }).value)
      : professionValue
  const [state, setState] = useState<{ id: unknown; rows: ProfessionDegreeRow[] } | null>(null)

  useEffect(() => {
    if (id === null || id === undefined || id === '') return
    const controller = new AbortController()
    const url = `${config.serverURL}${config.routes.api}/professions/${encodeURIComponent(String(id))}?depth=0&draft=true&select[degrees]=true`
    fetch(url, { credentials: 'include', signal: controller.signal })
      .then((response) => (response.ok ? response.json() : null))
      .then((doc: { degrees?: ProfessionDegreeRow[] } | null) =>
        setState({ id, rows: doc?.degrees ?? [] }),
      )
      .catch(() => {})
    return () => controller.abort()
  }, [id, config.serverURL, config.routes.api])

  if (id === null || id === undefined || id === '') return null
  return state && state.id === id ? state.rows : null
}
