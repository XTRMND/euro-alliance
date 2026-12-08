import Link from 'next/link'
import { getTranslations } from 'next-intl/server'
import { withHighlight } from '@/components/patterns/Highlight'
import { TornBand } from '@/components/patterns/TornBand'
import { Button } from '@/components/ui/Button'
import { RevealOnScroll } from '@/components/visuals/RevealOnScroll'
import { Tape } from '@/components/visuals/Tape'
import { routes } from '@/lib/routes'
import landing from '@/styles/landing.module.css'
import styles from './PriceBand.module.css'

// «Цена по оферта» on Translations (800:513, Trello #47): the navy torn band with the heading,
// the lead and the two actions on the left, and on the right a quote slip, a white sheet of paper
// under a strip of tape, tilted 1°: what the price depends on as numbered rows (800:508), a
// perforation with a notch at each side, and «Цена … по оферта» as its last line, the answer in
// handwriting. The slip is paper for the eye and an ordered list for everything else. Both
// actions open the wizard on translations, as before.

type PriceBandProps = {
  id: string
  anchor?: string | null
  heading?: string | null
  highlight?: string | null
  lead?: string | null
  items: { title: string; text?: string | null }[]
}

const pad = (n: number) => String(n).padStart(2, '0')

export async function PriceBand({ id, anchor, heading, highlight, lead, items }: PriceBandProps) {
  const t = await getTranslations('priceFactors')
  return (
    <TornBand
      id={anchor ?? undefined}
      labelledBy={heading ? id : undefined}
      className={anchor ? styles.anchor : undefined}
    >
      <div className={[styles.inner, landing.revealItems].join(' ')}>
        <RevealOnScroll />
        <div className={styles.copy}>
          {heading && (
            <h2 id={id} className={styles.title}>
              {withHighlight(heading, highlight)}
            </h2>
          )}
          {lead && <p className={styles.lead}>{lead}</p>}
          <div className={styles.actions}>
            <Button variant="accent" href={routes.contact('prevodi')}>
              {t('quote')}
            </Button>
            <Link href={routes.contact('prevodi')} prefetch={false} className={styles.link}>
              {t('framework')}
            </Link>
          </div>
        </div>
        {items.length > 0 && (
          <div className={styles.slip}>
            <Tape className={styles.tape} />
            <ol className={styles.rows}>
              {items.map((item, i) => (
                <li key={i} className={styles.row}>
                  <span className={styles.number} aria-hidden="true">
                    {pad(i + 1)}
                  </span>
                  <span className={styles.body}>
                    <strong className={styles.rowTitle}>{item.title}</strong>
                    {item.text && <span className={styles.rowText}>{item.text}</span>}
                  </span>
                </li>
              ))}
            </ol>
            <p className={styles.total}>
              <span className={styles.totalLabel}>{t('total')}</span>{' '}
              <span className={styles.totalValue}>{t('byQuote')}</span>
            </p>
          </div>
        )}
      </div>
    </TornBand>
  )
}
