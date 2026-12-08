import type { ReactNode } from 'react'
import { getTranslations } from 'next-intl/server'
import { SectionHeading } from '@/components/patterns/SectionHeading'
import styles from './BenefitsDiagram.module.css'
import landing from '@/styles/landing.module.css'
import { RevealOnScroll } from '@/components/visuals/RevealOnScroll'

// «Какво получават завършилите» (594:6275 / 595:5755): up to six benefits around the sample of the
// document the degree's courses end with, from «Документи и лицензи». From 1024px the first three
// sit on the left (right-aligned), the rest on the right, each with a dashed leader and a sand dot
// pointing at the document (Figma's leaders, in the token colours). Below 1024px the document comes
// first, a dashed curve from under its caption to the rail, then the benefits down the rail with a
// dot each. Without a sample the benefits stand in two
// columns, and the leaders go.

type Benefit = { title: string; text?: string | null; id?: string | null }

/** Figma's three leaders (629:6342, 629:6344, 629:6346): down, level and up towards the scan. */
const leaders = ['M0.5 0.5 48.27 30.52', 'M0.5 2.23 48.27 0.5', 'M0.5 35 48.27 0.5'] as const

function Leader({ index, side }: { index: number; side: 'left' | 'right' }) {
  const path = leaders[index % leaders.length]
  return (
    <svg
      className={styles.leader}
      data-side={side}
      data-shape={index % leaders.length}
      viewBox="0 0 48.77 36"
      preserveAspectRatio="none"
      aria-hidden="true"
    >
      <path d={path} />
    </svg>
  )
}

export async function BenefitsDiagram({
  benefits,
  document,
}: {
  benefits: Benefit[]
  /** The sample's Document photo, captioned «Удостоверение · образец 3-37 · II степен». */
  document: ReactNode | null
}) {
  const t = await getTranslations('profession.benefits')
  const items = benefits.slice(0, 6)
  const half = Math.ceil(items.length / 2)
  const columns = [items.slice(0, half), items.slice(half)] as const
  return (
    <section
      className={[styles.section, landing.revealItems].join(' ')}
      aria-labelledby="benefits-title"
    >
      <RevealOnScroll />
      <SectionHeading
        title={t('title')}
        highlight={t('highlight')}
        kicker={t('kicker')}
        id="benefits-title"
        className={styles.heading}
      />
      <div className={styles.diagram} data-sample={document ? '' : undefined}>
        {document && <div className={styles.document}>{document}</div>}
        {document && (
          <svg
            className={styles.connector}
            viewBox="0 0 200 44"
            preserveAspectRatio="none"
            aria-hidden="true"
          >
            <path d="M0.5 43.5C0.5 16 40 4 199.5 0.5" vectorEffect="non-scaling-stroke" />
          </svg>
        )}
        {columns.map((column, c) => (
          <ol
            key={c}
            className={styles.column}
            data-side={c === 0 ? 'left' : 'right'}
            start={c === 0 ? 1 : half + 1}
          >
            {column.map((benefit, i) => (
              <li key={benefit.id ?? i} className={styles.benefit}>
                <span className={styles.number} aria-hidden="true">
                  {String(c * half + i + 1).padStart(2, '0')}
                </span>
                <h3 className={styles.title}>{benefit.title}</h3>
                {benefit.text && <p className={styles.text}>{benefit.text}</p>}
                {document && <Leader index={i} side={c === 0 ? 'left' : 'right'} />}
                <span className={styles.dot} aria-hidden="true" />
              </li>
            ))}
          </ol>
        ))}
      </div>
    </section>
  )
}
