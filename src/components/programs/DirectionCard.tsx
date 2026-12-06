import Link from 'next/link'
import { getTranslations } from 'next-intl/server'
import { Tape } from '@/components/visuals/Tape'
import { availabilityOf } from '@/lib/availability'
import { professionDegrees } from '@/lib/professions'
import { routes } from '@/lib/routes'
import type { Profession } from '@/payload-types'
import styles from './DirectionCard.module.css'

// A professional direction on «Професии и специалности» (Direction 041 … in 236:3759): a taped
// white card with the direction's code and name, then a row per profession: its name, its code
// and its qualification degrees («II, III степен»). The name links to the profession's page (Trello
// #27; the listing's own redesign is #39). A profession switched off
// with «Остави страницата с бележка» is greyed out with «не се провежда в момента»; one hidden
// isn't read at all (Trello #28; the design comes in #33).

export async function DirectionCard({
  code,
  name,
  professions,
}: {
  code: string
  name: string
  professions: Profession[]
}) {
  const t = await getTranslations('program.professions')
  return (
    <article className={styles.card}>
      <Tape className={styles.tape} />
      <h3 className={styles.head}>
        <span className={styles.chip}>{code}</span> <span className={styles.name}>{name}</span>
      </h3>
      <ul className={styles.rows}>
        {professions.map((profession) => (
          <li
            key={profession.id}
            className={styles.row}
            data-paused={availabilityOf(profession) === 'paused' || undefined}
          >
            <span className={styles.profession}>
              {profession.slug ? (
                <Link
                  href={routes.profession(profession.slug)}
                  prefetch={false}
                  className={styles.link}
                >
                  {profession.name}
                </Link>
              ) : (
                profession.name
              )}
              {availabilityOf(profession) === 'paused' && (
                <span className={styles.paused}>{t('paused')}</span>
              )}
            </span>
            <span className={styles.code}>
              <span className="sr-only">{t('code')} </span>
              {profession.code}
            </span>
            <span className={styles.degrees}>
              {t('degrees', { degrees: professionDegrees(profession.degrees).join(', ') })}
            </span>
          </li>
        ))}
      </ul>
    </article>
  )
}
