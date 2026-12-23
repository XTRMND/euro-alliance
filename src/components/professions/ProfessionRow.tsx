import Link from 'next/link'
import { Sticker, type StickerTopic } from '@/components/visuals/Sticker'
import styles from './ProfessionRow.module.css'

// Profession row (`v2 / Profession row`, 972:4266; Trello #67, #68): a licensed profession (with
// a course on the site or without), or a programme for teachers. The profession's own sticker (left out with
// `Show sticker` off), its code, its name and degrees, and «Запитване →», which opens the inquiry
// wizard with it named. On a phone the code moves under the name («041101 · II и III степен»). The
// caller renders it inside a list (<ul> or <ol>).
//
// `enrol` (the user, 23.12.2026): a row with a course that has a start date says «Записване →» in
// sand and opens its courses. Sand text on the white sheet would be 2.2:1, so it's the highlighter's
// pair, navy on a sand label (5.5:1), not in Figma.

type ProfessionRowProps = {
  sticker?: StickerTopic | null
  code?: string | null
  name: string
  pageHref?: string
  /** «II и III степен». */
  degrees?: string
  href: string
  labels: {
    /** Read before the code by a screen reader: «Код». */
    code: string
    /** «Запитване», or «Записване» with `enrol`. */
    inquire: string
    /** Read after it, so each link names its row: «за Оперативно счетоводство». */
    inquireAbout: string
  }
  /** A teachers' programme (237:3686 / 249:3908): no sticker, the name 17/23 and the link 15px
   *  on phones too. */
  variant?: 'profession' | 'programme'
  /** It has a course with a start date: the link is the sand «Записване →». */
  enrol?: boolean
  className?: string
}

export function ProfessionRow({
  sticker,
  code,
  name,
  pageHref,
  degrees,
  href,
  labels,
  variant = 'profession',
  enrol = false,
  className,
}: ProfessionRowProps) {
  const second = [code, degrees].filter(Boolean).join(' · ')
  return (
    <li
      className={[styles.row, variant === 'programme' && styles.programme, className]
        .filter(Boolean)
        .join(' ')}
    >
      {sticker && <Sticker topic={sticker} sizes="40px" className={styles.sticker} />}
      {code && (
        <span className={styles.code}>
          <span className="sr-only">{labels.code} </span>
          {code}
        </span>
      )}
      <span className={styles.text}>
        {pageHref ? (
          <Link className={styles.name} href={pageHref} prefetch={false}>
            {name}
          </Link>
        ) : (
          <span className={styles.name}>{name}</span>
        )}
        {degrees && <span className={styles.degrees}>{degrees}</span>}
        {second && (
          <span className={styles.second}>
            {code && <span className="sr-only">{labels.code} </span>}
            {second}
          </span>
        )}
      </span>
      <Link
        href={href}
        prefetch={false}
        className={[styles.inquire, enrol && styles.enrol].filter(Boolean).join(' ')}
      >
        {labels.inquire}
        <span className="sr-only"> {labels.inquireAbout}</span>
        <span aria-hidden="true"> →</span>
      </Link>
    </li>
  )
}
