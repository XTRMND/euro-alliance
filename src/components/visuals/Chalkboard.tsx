import type { ReactNode } from 'react'
import styles from './Chalkboard.module.css'

// A drawn chalkboard («Педагогически специалисти» v2, 911:1703 and 912:1698; Trello #57): a sand
// frame with 8px corners and a hard, soft-navy shadow, the navy slate, which holds whatever the
// page puts there, and under it the tray with two pieces of chalk. CSS, never an image; the tray
// is decoration. The teachers' page has it where «Компютърно обучение» has a browser window.

export function Chalkboard({
  children,
  className,
  slateClassName,
}: {
  children?: ReactNode
  className?: string
  slateClassName?: string
}) {
  return (
    <div className={[styles.board, className].filter(Boolean).join(' ')}>
      <div className={[styles.slate, slateClassName].filter(Boolean).join(' ')}>{children}</div>
      <span className={styles.tray} aria-hidden="true">
        <span />
        <span />
      </span>
    </div>
  )
}
