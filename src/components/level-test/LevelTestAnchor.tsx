'use client'

import type { ReactNode } from 'react'
import { Button } from '@/components/ui/Button'
import { type AnalyticsEvents, track } from '@/lib/analytics'

/**
 * A link to a level test's Google Form, in a new tab: the ticket's Primary button, or the plain
 * link under a course's price. Reports `level_test_click` (statistics consent only). The address
 * is only ever an `href`, and only one src/lib/level-test.ts takes.
 */
export function LevelTestAnchor({
  href,
  event,
  button = false,
  className,
  children,
}: {
  href: string
  event: AnalyticsEvents['level_test_click']
  button?: boolean
  className?: string
  children: ReactNode
}) {
  const onClick = () => track('level_test_click', event)
  return button ? (
    <Button
      href={href}
      className={className}
      target="_blank"
      rel="noopener noreferrer"
      onClick={onClick}
    >
      {children}
    </Button>
  ) : (
    <a
      href={href}
      className={className}
      target="_blank"
      rel="noopener noreferrer"
      onClick={onClick}
    >
      {children}
    </a>
  )
}
