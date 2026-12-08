import Link from 'next/link'
import { getTranslations } from 'next-intl/server'
import { withHighlight } from '@/components/patterns/Highlight'
import { TornBand } from '@/components/patterns/TornBand'
import { Img } from '@/components/ui/Img'
import { Tape } from '@/components/visuals/Tape'
import { routes } from '@/lib/routes'
import type { FundedProject, Media } from '@/payload-types'
import styles from './FundingBand.module.css'

// «Финансиране» (575:5608 / 576:5186): the navy torn band of the project the degree's courses are
// funded by. «Обучението е безплатно» when every course is free, else the project's title; the
// project's text for its courses, «Повече за проекта →» (its dialog on the Projects page) and its
// EU logo strip on a taped white label, exactly as supplied (publicity rules); beside it the
// project's figures as a ledger («808 140 лв · Стойност на проекта · Стратегически план …»).
// Below 1024px the ledger follows the text and the link and the label come last (598:5670).

type BandProject = Pick<FundedProject, 'title' | 'slug' | 'professionPage' | 'logoStrip'>

export async function FundingBand({ project, free }: { project: BandProject; free: boolean }) {
  const t = await getTranslations('profession.funding')
  const strip =
    project.logoStrip && typeof project.logoStrip === 'object' ? (project.logoStrip as Media) : null
  const figures = project.professionPage?.figures ?? []
  const text = project.professionPage?.courseText
  return (
    <TornBand labelledBy="funding-title">
      <div className={styles.inner}>
        <div className={styles.statement}>
          <p className={styles.kicker}>{t('kicker')}</p>
          <h2 className={styles.title} id="funding-title">
            {free ? withHighlight(t('free'), t('freeHighlight')) : project.title}
          </h2>
          {text && <p className={styles.text}>{text}</p>}
          {project.slug && (
            <Link href={routes.projects(project.slug)} prefetch={false} className={styles.more}>
              {t('more')} <span aria-hidden="true">→</span>
            </Link>
          )}
          {strip?.url && (
            <span className={styles.label}>
              <Tape className={styles.tape} />
              <Img
                src={strip.url}
                alt={strip.alt}
                width={strip.width ?? 390}
                height={strip.height ?? 214}
                unoptimized
                className={styles.strip}
              />
            </span>
          )}
        </div>
        {figures.length > 0 && (
          <dl className={styles.ledger}>
            {figures.map((figure, i) => (
              <div key={figure.id ?? i} className={styles.figure}>
                <dt className={styles.labels}>
                  <span className={styles.figureLabel}>{figure.label}</span>
                  {figure.note && <span className={styles.note}>{figure.note}</span>}
                </dt>
                <dd className={styles.value}>{figure.value}</dd>
              </div>
            ))}
          </dl>
        )}
      </div>
    </TornBand>
  )
}
