import { Chalkboard } from './Chalkboard'
import { Halftone } from './Halftone'
import { Sticker, type StickerTopic } from './Sticker'
import { Tape } from './Tape'
import styles from './ChalkboardArt.module.css'

// The hero art of «Педагогически специалисти» (911:1533, Trello #57): a chalkboard at −1.5° with
// the programme's sticker on its slate over faint white halftone, a ruled sheet with a sand margin
// line behind it at 5°, and a strip of tape on the sheet. On Figma's 420 × 500 stage, scaled with
// its column. The count bubble is the hero's own, over the lower left, with a white edge. It lands
// once: the board settles into place (docs/motion.md § 2).

export function ChalkboardArt({
  topic,
  sizes = '(min-width: 1024px) 280px, 58vw',
  className,
}: {
  topic: StickerTopic
  sizes?: string
  className?: string
}) {
  return (
    <div className={[styles.art, className].filter(Boolean).join(' ')}>
      <div className={styles.stage}>
        <span className={styles.sheet} aria-hidden="true" />
        <Chalkboard className={styles.board}>
          <Halftone pattern="panel" className={styles.dots} />
          <Sticker topic={topic} sizes={sizes} eager preload className={styles.sticker} />
        </Chalkboard>
        <Tape className={styles.tape} />
      </div>
    </div>
  )
}
