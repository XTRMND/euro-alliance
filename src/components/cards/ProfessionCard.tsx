import Link from 'next/link'
import { Halftone } from '@/components/visuals/Halftone'
import { Sticker, type StickerTopic } from '@/components/visuals/Sticker'
import styles from './ProfessionCard.module.css'

// Profession card (`v2 / Profession card`, 938:2227, State=Linked; Trello #67): a profession or a
// programme of «Професионално обучение» that has courses on the site. The sticker on a halftone
// tile, a kicker («081105 · Селско стопанство», or «Програма»), the degrees (a profession only),
// the name, and at the foot the computed count and «Към професията →». The name's link covers the
// card. Every text comes from the caller (the CMS, or messages/*.json for the labels).

type ProfessionCardProps = {
  href: string
  sticker?: StickerTopic | null
  kicker: string
  /** «II и III степен»; a programme has none. */
  degrees?: string
  title: string
  /** «2 курса»; left out when there's nothing to count. */
  count?: string
  open: string
  headingLevel?: 'h2' | 'h3'
}

export function ProfessionCard({
  href,
  sticker,
  kicker,
  degrees,
  title,
  count,
  open,
  headingLevel: Heading = 'h3',
}: ProfessionCardProps) {
  return (
    <article className={styles.card}>
      <div className={styles.top}>
        <div className={styles.head}>
          {sticker && (
            <span className={styles.tile}>
              <Halftone pattern="sticker-tile" />
              <Sticker topic={sticker} sizes="46px" className={styles.sticker} />
            </span>
          )}
          <p className={styles.meta}>
            <span className={styles.kicker}>{kicker}</span>
            {degrees && <span className={styles.degrees}>{degrees}</span>}
          </p>
        </div>
        <Heading className={styles.title}>
          <Link href={href} prefetch={false} className={styles.link}>
            {title}
          </Link>
        </Heading>
      </div>
      <p className={styles.foot}>
        {count && <span className={styles.count}>{count}</span>}
        <span className={styles.open} aria-hidden="true">
          {open} →
        </span>
      </p>
    </article>
  )
}
