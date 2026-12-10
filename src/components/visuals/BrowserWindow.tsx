import type { ReactNode } from 'react'
import styles from './BrowserWindow.module.css'

// A drawn browser window («Компютърно обучение» v2, 895:1338 and 909:1532; Trello #56): white,
// a 2px navy outline, 10px corners and a hard sand shadow; a title bar with three dots, navy or
// light sand, and under it the screen, which holds whatever the page puts there. The chrome is
// CSS, never an image, and is decoration: only the screen's content is read out. The address is
// text (the steps' window shows where its button leads); `true` draws the empty bar of the hero's
// window.

type BrowserWindowProps = {
  tone?: 'navy' | 'sand'
  /** The address bar: its text, or `true` for an empty one. */
  address?: string | true
  children?: ReactNode
  className?: string
  screenClassName?: string
}

export function BrowserWindow({
  tone = 'navy',
  address,
  children,
  className,
  screenClassName,
}: BrowserWindowProps) {
  return (
    <div className={[styles.window, className].filter(Boolean).join(' ')} data-tone={tone}>
      <div className={styles.bar} aria-hidden="true">
        <span className={styles.dots}>
          <span />
          <span />
          <span />
        </span>
        {address === true && <span className={styles.blank} />}
        {typeof address === 'string' && <span className={styles.address}>{address}</span>}
      </div>
      <div className={[styles.screen, screenClassName].filter(Boolean).join(' ')}>{children}</div>
    </div>
  )
}

/**
 * The pointer beside a window (896:1581): white, a navy outline and the same hard sand shadow.
 * 46 × 71 in the frame; the parent places and sizes it.
 */
export function Cursor({ className }: { className?: string }) {
  const arrow = 'M3.54 3.65V58.5L16.98 46.12L26.18 67.35L35.38 63.45L26.18 42.58H43.17L3.54 3.65Z'
  return (
    <svg
      className={[styles.cursor, className].filter(Boolean).join(' ')}
      viewBox="0 0 50 75"
      aria-hidden="true"
    >
      <path d={arrow} transform="translate(4 4)" className={styles.cursorShadow} />
      <path d={arrow} className={styles.cursorArrow} />
    </svg>
  )
}
