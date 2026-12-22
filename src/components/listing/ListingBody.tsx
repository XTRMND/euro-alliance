import Link from 'next/link'
import type { ReactNode } from 'react'
import { CourseGrid } from '@/components/patterns/CourseGrid'
import { Button } from '@/components/ui/Button'
import styles from './Listing.module.css'
import { SortSelect } from './SortSelect'

// The body of a course listing (Trello #39; «Езици» 80:908, «Професии» 629:12086): the homepage's
// tabs, a row of chips with a small sticker each, the count with the sort, the course cards and
// «Покажи още». Tabs and chips are links: every view has an address, the server renders it, and
// the page works without scripts. A tab or chip that would show nothing isn't in the lists the
// page passes. «Професии» with fewer than four results ends its row with a note card.

export const resultsId = 'kursove'

export type ListingOption = {
  key: string
  label: string
  href: string
  current: boolean
  icon?: ReactNode
}
type Option = ListingOption

/** A listing's tabs, as on the homepage: links, so every view has an address. */
export function ListingTabs({ label, tabs }: { label: string; tabs: Option[] }) {
  return (
    <nav aria-label={label} className={styles.tabs}>
      {tabs.map((tab) => (
        <Link
          key={tab.key}
          href={tab.href}
          prefetch={false}
          scroll={false}
          aria-current={tab.current ? 'true' : undefined}
          className={styles.tab}
        >
          {tab.label}
        </Link>
      ))}
    </nav>
  )
}

type ListingBodyProps = {
  tabs: Option[]
  chips: Option[]
  labels: {
    tabs: string
    chips: string
    count: string
    showMore: string
    shown: string
    empty: string
    reset: string
  }
  sort: Parameters<typeof SortSelect>[0]
  /** The server-rendered cards, in order. */
  cards: ReactNode[]
  total: number
  /** The view with twelve more courses. */
  moreHref: string
  /** The listing without tab or chip, for the empty state. */
  resetHref: string
  /** A card that fills the rest of the last row (fewer than four results). */
  note?: ReactNode
}

export function ListingBody({
  tabs,
  chips,
  labels,
  sort,
  cards,
  total,
  moreHref,
  resetHref,
  note,
}: ListingBodyProps) {
  const filtered =
    tabs.some((tab) => tab.current && tab.key !== 'all') ||
    chips.some((chip) => chip.current && chip.key !== 'all')
  return (
    <section id={resultsId} className={styles.body} aria-labelledby="results-count">
      {(tabs.length > 1 || chips.length > 1) && (
        <div className={styles.filters}>
          {tabs.length > 1 && <ListingTabs label={labels.tabs} tabs={tabs} />}
          {chips.length > 1 && (
            <nav aria-label={labels.chips} className={styles.chips}>
              {chips.map((chip) => (
                <Link
                  key={chip.key}
                  href={chip.href}
                  prefetch={false}
                  scroll={false}
                  aria-current={chip.current ? 'true' : undefined}
                  className={styles.chip}
                >
                  {chip.icon && <span className={styles.chipIcon}>{chip.icon}</span>}
                  {chip.label}
                </Link>
              ))}
            </nav>
          )}
        </div>
      )}

      <div className={styles.head}>
        <h2 id="results-count" className={styles.count}>
          {labels.count}
        </h2>
        {total > 1 && <SortSelect {...sort} />}
      </div>
      <p role="status" className="sr-only">
        {labels.count}
      </p>

      {cards.length > 0 || note ? (
        <CourseGrid trailing={note} cardsBefore={cards.length}>
          {cards}
        </CourseGrid>
      ) : (
        <div className={styles.empty}>
          <p>{labels.empty}</p>
          {filtered && (
            <Button href={resetHref} variant="secondary" scroll={false}>
              {labels.reset}
            </Button>
          )}
        </div>
      )}

      {cards.length < total && (
        <div className={styles.more}>
          <Button href={moreHref} variant="secondary" scroll={false} className={styles.moreButton}>
            {labels.showMore}
          </Button>
          <p className={styles.shown}>{labels.shown}</p>
        </div>
      )}
    </section>
  )
}
