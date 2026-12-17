'use client'

import { useEffect, useState, type ReactNode } from 'react'
import { ScrollArrows } from '@/components/patterns/ScrollArrows'
import { useScrollRow } from '@/components/patterns/useScrollRow'
import type { UpcomingFilter } from '@/lib/courses'
import styles from './UpcomingTabs.module.css'

// The tabs over the upcoming courses (48:231): in-page filters, so toggle buttons, not links
// (docs/motion.md § 8). The cards are rendered on the server; this only picks which to show, and
// what follows them: under «С ваучер» the voucher island (Trello #65), in the page only then.
// The cards are one row: where they don't all fit, it scrolls sideways (swiped, or ‹ › from
// 768px beside the section's «Всички курсове», as «Подобни курсове» on a course page) rather than
// wrapping (the user, 17.12.2026). The buttons show only while the row scrolls: at 1440px four
// cards fit, so they're taken to fit until measured.

type UpcomingTabsProps = {
  /** The section's title and «Всички курсове» (SectionHead), the ‹ › buttons beside them. */
  head: ReactNode
  label: string
  tabs: { filter: UpcomingFilter; label: string }[]
  items: { id: number; filters: UpcomingFilter[]; card: ReactNode }[]
  perTab: number
  /** The ‹ › buttons' names. */
  arrows: { previous: string; next: string }
  /** Shown under the cards while a tab is the active one: the voucher island under «С ваучер». */
  after?: Partial<Record<UpcomingFilter, ReactNode>>
}

export function UpcomingTabs({
  head,
  label,
  tabs,
  items,
  perTab,
  arrows,
  after,
}: UpcomingTabsProps) {
  const [active, setActive] = useState<UpcomingFilter>('all')
  const shown = items.filter((item) => item.filters.includes(active)).slice(0, perTab)
  const { ref, edges, step, update } = useScrollRow<HTMLUListElement>({ fits: true })

  // Another tab's cards start at the row's start.
  useEffect(() => {
    if (ref.current) ref.current.scrollLeft = 0
    update()
  }, [active, ref, update])

  return (
    <>
      <div className={styles.head}>
        <div className={styles.title}>{head}</div>
        {!(edges.start && edges.end) && (
          <div className={styles.controls}>
            <ScrollArrows labels={arrows} edges={edges} step={step} />
          </div>
        )}
      </div>
      {tabs.length > 0 && (
        <div role="group" aria-label={label} className={styles.tabs}>
          {tabs.map((tab) => (
            <button
              key={tab.filter}
              type="button"
              aria-pressed={tab.filter === active}
              className={styles.tab}
              onClick={() => setActive(tab.filter)}
            >
              {tab.label}
            </button>
          ))}
        </div>
      )}
      <ul ref={ref} className={styles.row}>
        {shown.map((item) => (
          <li key={item.id} className={styles.item}>
            {item.card}
          </li>
        ))}
      </ul>
      {after?.[active]}
    </>
  )
}
