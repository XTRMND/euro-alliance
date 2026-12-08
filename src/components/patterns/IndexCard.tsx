import type { ReactNode } from 'react'
import { Tape } from '@/components/visuals/Tape'
import { CountBubble } from './CountBubble'
import styles from './IndexCard.module.css'
import { List, type ListMarker } from './List'

// Index card (264:448): taped white card with a title, a count (a chip, or the navy bubble) and
// up to ten List rows from the CMS. Or, with `rows` (800:584, Trello #48), rows with a title and a
// description, all open (List row / With description, 800:508), an optional note in a sand box
// at the card's foot and, when the card has height to spare above the note, a sticker on the
// note's corner.

type IndexCardProps = {
  title: string
  marker: Exclude<ListMarker, 'box'>
  items?: { text: string; no?: string | null }[]
  /** Rows with a description under the title, numbered 01…; instead of `items`. */
  rows?: { title: string; description?: ReactNode }[]
  /** Shown as a chip after the title, or as a count bubble with `countLabel`. */
  count?: string | null
  countLabel?: string | null
  /** A note at the foot of a card with `rows`, whatever the card's height. */
  note?: string | null
  /** Decoration on the note's corner, shown only when at least 120px are spare above the note. */
  sticker?: ReactNode
  id?: string
  headingLevel?: 'h2' | 'h3'
  className?: string
}

const pad = (n: number) => String(n).padStart(2, '0')

export function IndexCard({
  title,
  marker,
  items = [],
  rows,
  count,
  countLabel,
  note,
  sticker,
  id,
  headingLevel: Heading = 'h3',
  className,
}: IndexCardProps) {
  const bubble = Boolean(count && countLabel)
  // A row's title is a heading one level under the card's, as the accordion's questions were.
  const RowHeading = Heading === 'h2' ? 'h3' : 'h4'
  return (
    <article
      id={id}
      className={[styles.card, rows && styles.described, bubble && styles.withBubble, className]
        .filter(Boolean)
        .join(' ')}
    >
      <Tape />
      <div className={styles.head}>
        <Heading className={styles.title}>{title}</Heading>
        {count && !countLabel && <span className={styles.chip}>{count}</span>}
      </div>
      {count && countLabel && (
        <CountBubble number={count} label={countLabel} className={styles.bubble} />
      )}
      {rows ? (
        <>
          <ol className={styles.rows}>
            {rows.map((row, i) => (
              <li key={i} className={styles.row}>
                <span className={styles.number} aria-hidden="true">
                  {pad(i + 1)}
                </span>
                <div className={styles.body}>
                  <RowHeading className={styles.rowTitle}>{row.title}</RowHeading>
                  {row.description && <div className={styles.rowText}>{row.description}</div>}
                </div>
              </li>
            ))}
          </ol>
          {note && (
            <>
              <div className={styles.spare} aria-hidden="true">
                {sticker && <span className={styles.sticker}>{sticker}</span>}
              </div>
              <p
                className={[styles.note, sticker ? styles.noteBeside : '']
                  .filter(Boolean)
                  .join(' ')}
              >
                {note}
              </p>
            </>
          )}
        </>
      ) : (
        <List marker={marker} items={items} />
      )}
    </article>
  )
}
