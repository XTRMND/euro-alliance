import Link from 'next/link'
import { Sticker, type StickerTopic } from '@/components/visuals/Sticker'
import styles from './ProfessionRow.module.css'

// Profession row (`v2 / Profession row`, 972:4266; Trello #67, #68): a licensed profession (with
// a course on the site or without), or a programme for teachers. The profession's own sticker (left out with
// `Show sticker` off), its code, its name and degrees, and «Запитване →», which opens the inquiry
// wizard with it named. On a phone the code moves under the name («041101 · II и III степен»). The
// caller renders it inside a list (<ul> or <ol>).

type ProfessionRowProps = {
  sticker?: StickerTopic | null
  code?: string | null
  name: string
  /** «II и III степен». */
  degrees?: string
  href: string
  labels: {
    /** Read before the code by a screen reader: «Код». */
    code: string
    /** «Запитване». */
    inquire: string
    /** Read after it, so each link names its row: «за Оперативно счетоводство». */
    inquireAbout: string
  }
  /** A teachers' programme (237:3686 / 249:3908): no sticker, the name 17/23 and the link 15px
   *  on phones too. */
  variant?: 'profession' | 'programme'
  className?: string
}

export function ProfessionRow({
  sticker,
  code,
  name,
  degrees,
  href,
  labels,
  variant = 'profession',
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
        <span className={styles.name}>{name}</span>
        {degrees && <span className={styles.degrees}>{degrees}</span>}
        {second && (
          <span className={styles.second}>
            {code && <span className="sr-only">{labels.code} </span>}
            {second}
          </span>
        )}
      </span>
      <Link href={href} prefetch={false} className={styles.inquire}>
        {labels.inquire}
        <span className="sr-only"> {labels.inquireAbout}</span>
        <span aria-hidden="true"> →</span>
      </Link>
    </li>
  )
}
