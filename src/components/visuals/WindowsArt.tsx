import { BrowserWindow, Cursor } from './BrowserWindow'
import { Halftone } from './Halftone'
import { Sticker, type StickerTopic } from './Sticker'
import { Tape } from './Tape'
import styles from './WindowsArt.module.css'

// The hero art of «Компютърно обучение» (895:1338, Trello #56): two stacked windows on a 420 × 500
// stage, the back one with a light sand bar at 3°, the front one navy at −1.5° with the
// programme's sticker on its halftone screen, a strip of tape over the back window and the
// pointer at the front one's corner. Laid out in frame pixels and scaled with its column. The
// count bubble is the hero's own, over the lower left. It lands once: the front window settles
// into place (docs/motion.md § 2).

export function WindowsArt({
  topic,
  sizes = '(min-width: 1024px) 290px, 60vw',
  className,
}: {
  topic: StickerTopic
  sizes?: string
  className?: string
}) {
  return (
    <div className={[styles.art, className].filter(Boolean).join(' ')}>
      <div className={styles.stage}>
        <BrowserWindow tone="sand" className={styles.back} screenClassName={styles.screen}>
          <Halftone pattern="panel" className={styles.backDots} />
        </BrowserWindow>
        <BrowserWindow address className={styles.front} screenClassName={styles.screen}>
          <Halftone pattern="panel" className={styles.frontDots} />
          <Sticker topic={topic} sizes={sizes} eager preload className={styles.sticker} />
        </BrowserWindow>
        <Tape className={styles.tape} />
        <Cursor className={styles.cursor} />
      </div>
    </div>
  )
}
