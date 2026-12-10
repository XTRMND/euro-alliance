import type { ReactNode } from 'react'
import { withHighlight } from '@/components/patterns/Highlight'
import { LinkifiedText } from '@/components/patterns/LinkifiedText'
import { Chalkboard } from '@/components/visuals/Chalkboard'
import { Halftone } from '@/components/visuals/Halftone'
import { RevealOnScroll } from '@/components/visuals/RevealOnScroll'
import landing from '@/styles/landing.module.css'
import styles from './FormatsBoard.module.css'

// «Обучения за педагогически специалисти» (912:1690, Trello #57), on paper: the heading with its
// highlight on a line of its own and the primary button on the left; on the right the formats as
// numbered rows on a chalkboard, written in chalk (Caveat Bold, white on the slate, live text;
// a generic cursive until the page has loaded). It replaced the navy torn band. A «Стъпки»
// section with the board layout: the rows are its steps (two to five fit; more make the board
// taller), the button its callout's. A lead, a warning or a note shows when the section has one;
// the teachers' page has none.

type FormatsBoardProps = {
  id: string
  anchor?: string | null
  heading?: string | null
  highlight?: string | null
  lead?: string | null
  warning?: { title?: string | null; text?: string | null } | null
  steps: { title: string; text?: string | null }[]
  note?: string | null
  /** The primary button, already linked. */
  action?: ReactNode
}

const pad = (n: number) => String(n).padStart(2, '0')

export function FormatsBoard({
  id,
  anchor,
  heading,
  highlight,
  lead,
  warning,
  steps,
  note,
  action,
}: FormatsBoardProps) {
  return (
    <section
      id={anchor ?? undefined}
      className={[styles.section, landing.revealItems].join(' ')}
      aria-labelledby={heading ? id : undefined}
    >
      <RevealOnScroll />
      <div className={styles.copy}>
        {heading && (
          <h2 id={id} className={styles.title}>
            {withHighlight(heading, highlight)}
          </h2>
        )}
        {lead && <p className={styles.lead}>{lead}</p>}
        {(warning?.title || warning?.text) && (
          <p className={styles.lead}>
            {warning.title && <strong>{warning.title}</strong>}
            {warning.title && warning.text && ' '}
            {warning.text && <LinkifiedText text={warning.text} />}
          </p>
        )}
        {action && <div className={styles.action}>{action}</div>}
      </div>
      {steps.length > 0 && (
        <Chalkboard className={styles.board} slateClassName={styles.slate}>
          <span className={styles.corner} aria-hidden="true">
            <Halftone pattern="panel" className={styles.dots} />
          </span>
          <ol className={styles.list}>
            {steps.map((step, i) => (
              <li key={i} className={styles.row}>
                <span className={styles.number} aria-hidden="true">
                  {pad(i + 1)}
                </span>
                <span className={styles.chalk}>
                  {step.title}
                  {step.text && <span className={styles.rowText}>{step.text}</span>}
                </span>
              </li>
            ))}
          </ol>
          {note && <p className={styles.note}>{note}</p>}
        </Chalkboard>
      )}
    </section>
  )
}
