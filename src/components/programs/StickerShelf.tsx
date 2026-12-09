import type { CSSProperties } from 'react'
import { Sticker, type StickerTopic } from '@/components/visuals/Sticker'
import styles from './StickerShelf.module.css'

// Sticker shelf (804:6341 / 835:12439, Trello #51): a programme's parts as die-cut stickers in
// the order they're entered, each with its number and its name under it. Eight to a row from
// 1280px, four from 640px, two on a phone. The stickers are decoration (the name says what each
// means) and lean a few degrees, each its own way, as in the frame.

const tilts = [4, 4, -3, 2, 3, -4, -2, -3]

const pad = (n: number) => String(n).padStart(2, '0')

export function StickerShelf({
  items,
  labelledBy,
}: {
  items: { id?: string | null; title: string; sticker: StickerTopic }[]
  labelledBy?: string
}) {
  return (
    <ol className={styles.shelf} aria-labelledby={labelledBy}>
      {items.map((item, i) => (
        <li key={item.id ?? i} className={styles.item}>
          <span
            className={styles.sticker}
            style={{ '--tilt': `${tilts[i % tilts.length]}deg` } as CSSProperties}
          >
            <Sticker topic={item.sticker} sizes="122px" />
          </span>
          <span className={styles.number} aria-hidden="true">
            {pad(i + 1)}
          </span>
          <span className={styles.title}>{item.title}</span>
        </li>
      ))}
    </ol>
  )
}
