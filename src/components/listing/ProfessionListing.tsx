import type { ReactElement } from 'react'
import { getTranslations } from 'next-intl/server'
import { ProfessionCard } from '@/components/cards/ProfessionCard'
import { ProfessionRow } from '@/components/professions/ProfessionRow'
import { InquiryBand } from '@/components/shell/InquiryBand'
import { Button } from '@/components/ui/Button'
import { Tape } from '@/components/visuals/Tape'
import type { SiteCourse } from '@/lib/course-state'
import { startOfTodayInSofia } from '@/lib/format'
import { professionsEnrolling, professionsOverview } from '@/lib/listings'
import { degrees, professionDegrees } from '@/lib/professions'
import { anchors, routes, topicValues } from '@/lib/routes'
import type { Profession } from '@/payload-types'
import { ListingHero } from './ListingHero'
import styles from './ProfessionListing.module.css'

// «Професионално обучение» (236:3667 / 249:3659, Trello #67), where the old «Професии и
// специалности» page was: the professions, not their courses. A profession with a course on the
// site is a Profession card, as are «Компютърно обучение» (while it has a course) and
// «Педагогически специалисти» (always: its page holds the programmes), unless their page is
// hidden. Every licensed profession, a card's too, is a row of «Лицензирани професии», grouped by
// direction in two columns, its «Запитване →» opening the wizard with the profession named (the
// client, 20.12.2026); a profession with a course that has a start date says «Записване →» in
// sand instead and opens its courses (the user, 23.12.2026). A profession hidden with «Скрий
// напълно» is in neither. Nothing here is in the address.

type ProfessionListingProps = {
  courses: SiteCourse[]
  /** The published professions a visitor may see. */
  professions: Profession[]
  /** How many programmes for teachers are on the site. */
  teacherProgrammes: number
  /** The programme pages switched off («teachers», «computerCourses»). */
  hiddenPrograms: string[]
}

export async function ProfessionListing({
  courses,
  professions,
  teacherProgrammes,
  hiddenPrograms,
}: ProfessionListingProps) {
  const [t, tDegrees] = await Promise.all([
    getTranslations('listing.professions'),
    getTranslations('program.professions'),
  ])
  const overview = professionsOverview(professions, courses)
  const enrolling = professionsEnrolling(courses, startOfTodayInSofia())
  const list = (items: string[]) => new Intl.ListFormat('bg', { type: 'conjunction' }).format(items)
  const degreesOf = (profession: Profession) => {
    const have = professionDegrees(profession.degrees)
    return have.length ? tDegrees('degrees', { degrees: list(have) }) : undefined
  }
  // The degrees the licence covers, across the professions: «I, II и III степен».
  const licensed = degrees.filter((degree) =>
    professions.some((profession) => profession.degrees?.some((row) => row.degree === degree)),
  )
  const cards = [
    ...overview.withCourses.map(({ profession, courses: count }) => (
      <ProfessionCard
        key={profession.id}
        href={routes.profession(profession.slug ?? '')}
        sticker={profession.topic}
        kicker={`${profession.code} · ${profession.directionName}`}
        degrees={degreesOf(profession)}
        title={profession.name}
        count={t('courses', { count })}
        open={t('open')}
      />
    )),
    !hiddenPrograms.includes('computerCourses') && overview.computerCourses > 0 && (
      <ProfessionCard
        key="computer"
        href={routes.computerCourses()}
        sticker="computer"
        kicker={t('program')}
        title={t('programs.computer')}
        count={t('courses', { count: overview.computerCourses })}
        open={t('open')}
      />
    ),
    !hiddenPrograms.includes('teachers') && (
      <ProfessionCard
        key="teachers"
        href={routes.teachers()}
        sticker="teaching"
        kicker={t('program')}
        title={t('programs.teachers')}
        count={teacherProgrammes ? t('programmes', { count: teacherProgrammes }) : undefined}
        open={t('open')}
      />
    ),
  ].filter((card): card is ReactElement => Boolean(card))
  const rowLabels = (profession: Profession) => ({
    code: t('code'),
    inquire: enrolling.has(profession.id) ? t('enrol') : t('inquire'),
    inquireAbout: t('inquireAbout', { name: profession.name }),
  })
  const rowHref = (profession: Profession) =>
    enrolling.has(profession.id)
      ? `${routes.profession(profession.slug ?? '')}#${anchors.professionCourses}`
      : routes.inquireProfession(profession.slug ?? '')

  return (
    <>
      <ListingHero
        breadcrumb={[{ label: t('breadcrumb') }]}
        heading={t('heading')}
        highlight={t('highlight')}
        lead={licensed.length ? t('lead', { degrees: list(licensed) }) : t('leadPlain')}
        art={{ sticker: 'professional' }}
        bubble={
          professions.length
            ? {
                number: String(professions.length),
                label: t('bubble', { count: professions.length }),
              }
            : null
        }
        actions={<Button href={routes.contact(topicValues.course)}>{t('inquiry')}</Button>}
      />
      <div className={styles.body}>
        {cards.length > 0 && (
          <section className={styles.section} aria-labelledby="with-courses">
            <h2 id="with-courses" className={styles.heading}>
              {t('withCourses')}
            </h2>
            <ul className={styles.cards}>
              {cards.map((card) => (
                <li key={card.key}>{card}</li>
              ))}
            </ul>
          </section>
        )}
        {overview.licensed[0].length > 0 && (
          <section className={styles.licensed} aria-labelledby="licensed">
            <div className={styles.intro}>
              <h2 id="licensed" className={styles.heading}>
                {t('licensed.heading')}
              </h2>
              <p className={styles.lead}>{t('licensed.lead', { count: professions.length })}</p>
            </div>
            <div className={styles.sheet}>
              <Tape className={styles.tape} />
              {overview.licensed.map(
                (column, index) =>
                  column.length > 0 && (
                    <div key={index} className={styles.column}>
                      {column.map((direction) => (
                        <div key={direction.code} className={styles.direction}>
                          <h3 className={styles.directionHead}>
                            {direction.code} · {direction.name}
                          </h3>
                          <ul className={styles.rows}>
                            {direction.professions.map((profession) => (
                              <ProfessionRow
                                key={profession.id}
                                sticker={profession.topic}
                                code={profession.code}
                                name={profession.name}
                                degrees={degreesOf(profession)}
                                pageHref={
                                  profession.slug ? routes.profession(profession.slug) : undefined
                                }
                                href={rowHref(profession)}
                                labels={rowLabels(profession)}
                                enrol={enrolling.has(profession.id)}
                              />
                            ))}
                          </ul>
                        </div>
                      ))}
                    </div>
                  ),
              )}
            </div>
          </section>
        )}
      </div>
      <InquiryBand />
    </>
  )
}
