import styles from './ScrollArrows.module.css'

// The ‹ › buttons of a row that scrolls sideways (useScrollRow): in-page actions, so buttons,
// each disabled at its end of the row.

type ScrollArrowsProps = {
  labels: { previous: string; next: string }
  edges: { start: boolean; end: boolean }
  step: (direction: 1 | -1) => void
}

export function ScrollArrows({ labels, edges, step }: ScrollArrowsProps) {
  return (
    <>
      <button
        type="button"
        className={styles.arrow}
        aria-label={labels.previous}
        disabled={edges.start}
        onClick={() => step(-1)}
      >
        <span aria-hidden="true">‹</span>
      </button>
      <button
        type="button"
        className={styles.arrow}
        aria-label={labels.next}
        disabled={edges.end}
        onClick={() => step(1)}
      >
        <span aria-hidden="true">›</span>
      </button>
    </>
  )
}
