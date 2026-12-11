import type { ReactNode } from 'react'
import { getTranslations } from 'next-intl/server'
import { withHighlight } from '@/components/patterns/Highlight'
import { LinkifiedText } from '@/components/patterns/LinkifiedText'
import { BrowserWindow, Cursor } from '@/components/visuals/BrowserWindow'
import { Halftone } from '@/components/visuals/Halftone'
import { RevealOnScroll } from '@/components/visuals/RevealOnScroll'
import landing from '@/styles/landing.module.css'
import styles from './VoucherWindow.module.css'

// «Как да кандидатствате за безплатен ваучер» on «Компютърно обучение» (909:1519, Trello #56), on
// paper: the kicker, the heading with its highlight on a line of its own, the lead, the warning
// as a sand callout («Внимание!» in bold, then its text, whose phone and e-mail are links) and
// the primary button on the left; on the right the steps as numbered rows in a browser window,
// whose address bar names the site the button leads to. It replaced the navy torn band, so no
// navy section sits beside the inquiry band. A «Стъпки» section with the window layout; a part
// without content isn't rendered. The numbers are navy: sand text only on navy (01.11.2026).

type VoucherWindowProps = {
  id: string
  anchor?: string | null
  heading?: string | null
  highlight?: string | null
  lead?: string | null
  warning?: { title?: string | null; text?: string | null } | null
  steps: { title: string; text?: string | null }[]
  note?: string | null
  /** The site the button leads to, for the window's address bar. */
  address?: string
  /** The primary button, already linked. */
  action?: ReactNode
  /** Inside a section that already has the page's margins: no margins of its own. */
  inset?: boolean
}

const pad = (n: number) => String(n).padStart(2, '0')

export async function VoucherWindow({
  id,
  anchor,
  heading,
  highlight,
  lead,
  warning,
  steps,
  note,
  address,
  action,
  inset = false,
}: VoucherWindowProps) {
  const t = await getTranslations('voucherBand')
  return (
    <section
      id={anchor ?? undefined}
      className={[styles.section, inset && styles.inset, landing.revealItems]
        .filter(Boolean)
        .join(' ')}
      aria-labelledby={heading ? id : undefined}
    >
      <RevealOnScroll />
      <div className={styles.copy}>
        <p className={styles.kicker}>{t('kicker')}</p>
        {heading && (
          <h2 id={id} className={styles.title}>
            {withHighlight(heading, highlight)}
          </h2>
        )}
        {lead && <p className={styles.lead}>{lead}</p>}
        {(warning?.title || warning?.text) && (
          <p className={styles.warning}>
            {warning.title && <strong>{warning.title}</strong>}
            {warning.title && warning.text && ' '}
            {warning.text && <LinkifiedText text={warning.text} />}
          </p>
        )}
        {action && <div className={styles.action}>{action}</div>}
      </div>
      {steps.length > 0 && (
        <div className={styles.side}>
          <BrowserWindow address={address ?? true} screenClassName={styles.screen}>
            <Halftone pattern="system-corner" className={styles.dots} />
            <ol className={styles.list}>
              {steps.map((step, i) => (
                <li key={i} className={styles.step}>
                  <span className={styles.number} aria-hidden="true">
                    {pad(i + 1)}
                  </span>
                  <span className={styles.body}>
                    {step.title}
                    {step.text && <span className={styles.stepText}>{step.text}</span>}
                  </span>
                </li>
              ))}
            </ol>
            {note && <p className={styles.note}>{note}</p>}
          </BrowserWindow>
          <Cursor className={styles.cursor} />
        </div>
      )}
    </section>
  )
}
