import type { ReactNode } from 'react'
import { getTranslations } from 'next-intl/server'
import { Img } from '@/components/ui/Img'
import { ArrowIcon } from '@/components/ui/ArrowIcon'
import { Chip } from '@/components/ui/Chip'
import { Tape } from '@/components/visuals/Tape'
import type { Media } from '@/payload-types'
import styles from './ProjectCard.module.css'

// Project card (259:574, its #37 variants 564:381): a funded project with its status, facts
// (label and value rows), goals as chips under a visible label, and the EU logo strip, last and
// shown exactly as uploaded (publicity rules). Details=Link adds «Повече за проекта →», which
// opens the project on the Projects page; Details=Open takes the details (photo, text, documents,
// the programme's disclaimer) between the goals and the logos, in the project's dialog.

export type ProjectStage = 'current' | 'finished'

type ProjectCardProps = {
  title: string
  /** The status pill; the programme pages' card has none. */
  stage?: ProjectStage | null
  facts: { label: string; value: string }[]
  goals?: string[]
  logoStrip?: Media | null
  headingLevel?: 'h2' | 'h3'
  /** Details=Link: the project on the Projects page. `project` lets that page open its dialog. */
  more?: { href: string; project: string }
  /** Details=Open: what the dialog shows under the goals. */
  details?: ReactNode
  /** Details=Open: the photo above the status (ProjectDetails' photo). */
  photo?: ReactNode
  /** The heading's id, to name the dialog. */
  titleId?: string
  className?: string
}

export async function ProjectCard({
  title,
  stage,
  facts,
  goals = [],
  logoStrip,
  headingLevel: Heading = 'h3',
  more,
  details,
  photo,
  titleId,
  className,
}: ProjectCardProps) {
  const t = await getTranslations('projectCard')
  return (
    <article className={[styles.card, className].filter(Boolean).join(' ')}>
      <Tape />
      {photo}
      {stage && (
        <p className={styles.status} data-stage={stage}>
          {t(stage)}
        </p>
      )}
      <Heading id={titleId} className={styles.title}>
        {title}
      </Heading>
      {facts.length > 0 && (
        <dl className={styles.facts}>
          {facts.map(({ label, value }) => (
            <div key={label} className={styles.fact}>
              <dt>{label}</dt>
              <dd>{value}</dd>
            </div>
          ))}
        </dl>
      )}
      {goals.length > 0 && (
        <div className={styles.goals}>
          <p className={styles.goalsLabel}>{t('goals')}</p>
          <ul className={styles.chips}>
            {goals.map((goal) => (
              <li key={goal}>
                <Chip>{goal}</Chip>
              </li>
            ))}
          </ul>
        </div>
      )}
      {more && (
        <p className={styles.more}>
          <a href={more.href} data-project={more.project} className={styles.moreLink}>
            {t('more')}
            <ArrowIcon className={styles.arrow} />
          </a>
        </p>
      )}
      {details}
      {logoStrip?.url && (
        <div className={styles.logos}>
          <Img
            src={logoStrip.url}
            alt={logoStrip.alt}
            width={logoStrip.width ?? 560}
            height={logoStrip.height ?? 110}
            unoptimized
          />
        </div>
      )}
    </article>
  )
}
