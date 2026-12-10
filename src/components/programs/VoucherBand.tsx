import type { ReactNode } from 'react'
import { getTranslations } from 'next-intl/server'
import { withHighlight } from '@/components/patterns/Highlight'
import { LinkifiedText } from '@/components/patterns/LinkifiedText'
import { TornBand } from '@/components/patterns/TornBand'
import { RevealOnScroll } from '@/components/visuals/RevealOnScroll'
import landing from '@/styles/landing.module.css'
import styles from './VoucherBand.module.css'

// «Как да кандидатствате за безплатен ваучер» on «Компютърно обучение» (804:6409 / 805:5864,
// Trello #51): the navy torn band (TornBand, as «Финансиране» and «Цена по оферта») with the
// kicker, the heading, the lead and the warning on the left, and the steps as numbered rows
// between white hairlines on the right; the accent button under the copy, or under the steps and
// as wide as the page on a phone. A «Стъпки» section with the band layout: the warning is its
// callout («Внимание!» in bold, then its text, whose phone and e-mail are links), the button the
// callout's. A part without content isn't rendered. Without the kicker it is the band of any
// other programme: «Обучения за педагогически специалисти» (827:6713 / 831:6177, Trello #52), a
// heading, the button and the formats as rows, with no line under the last one.

type VoucherBandProps = {
  id: string
  anchor?: string | null
  /** «Обучение с ваучери» over the heading: the voucher band's. */
  kicker?: boolean
  heading?: string | null
  highlight?: string | null
  lead?: string | null
  warning?: { title?: string | null; text?: string | null } | null
  steps: { title: string; text?: string | null }[]
  note?: string | null
  /** The accent button, already linked. */
  action?: ReactNode
}

const pad = (n: number) => String(n).padStart(2, '0')

export async function VoucherBand({
  id,
  anchor,
  kicker = true,
  heading,
  highlight,
  lead,
  warning,
  steps,
  note,
  action,
}: VoucherBandProps) {
  const t = await getTranslations('voucherBand')
  return (
    <TornBand
      id={anchor ?? undefined}
      labelledBy={heading ? id : undefined}
      className={anchor ? styles.anchor : undefined}
    >
      <div
        className={[styles.inner, landing.revealItems].join(' ')}
        data-plain={kicker ? undefined : ''}
      >
        <RevealOnScroll />
        <div className={styles.copy}>
          {kicker && <p className={styles.kicker}>{t('kicker')}</p>}
          {heading && (
            <h2 id={id} className={styles.title}>
              {withHighlight(heading, highlight)}
            </h2>
          )}
          {lead && <p className={styles.text}>{lead}</p>}
          {(warning?.title || warning?.text) && (
            <p className={styles.text}>
              {warning.title && <strong className={styles.strong}>{warning.title}</strong>}
              {warning.title && warning.text && ' '}
              {warning.text && <LinkifiedText text={warning.text} />}
            </p>
          )}
        </div>
        {steps.length > 0 && (
          <div className={styles.steps}>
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
          </div>
        )}
        {action && <div className={styles.action}>{action}</div>}
      </div>
    </TornBand>
  )
}
