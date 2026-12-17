import Link from 'next/link'
import { getTranslations } from 'next-intl/server'
import { CountBubble } from '@/components/patterns/CountBubble'
import { cardTagWords } from '@/lib/card-tag-words'
import { levelText } from '@/lib/course-levels'
import { Halftone } from '@/components/visuals/Halftone'
import { Sticker } from '@/components/visuals/Sticker'
import { getProfessions } from '@/lib/cms'
import { awaitsGroup } from '@/lib/course-profession'
import { courseState } from '@/lib/course-state'
import { courseTags } from '@/lib/courses'
import { currentYear, formatDateLong, formatPrice, startOfTodayInSofia } from '@/lib/format'
import { hasProfession } from '@/lib/professions'
import { routes } from '@/lib/routes'
import type { SiteCourse } from '@/lib/course-state'
import type { Profession } from '@/payload-types'
import styles from './CourseCard.module.css'

// Course card (62:229): sticker art on the 42% halftone (no photo; docs/decisions.md), the level
// bubble when the course has a level, tags, a title that always reserves two lines, then its
// state (src/lib/course-state.ts): an upcoming group's start date and «Запиши се»; «В ход от …»
// and «Запитване»; «Няма насрочена дата», «Попитайте» instead of a price, and «Запитване» (the
// user, 02.11.2026). The shown group's price when it has one. The whole
// card is one link (the title's, stretched); the button is part of it, not a control of its own.
// Hover and keyboard focus deepen the shadow and lift the sticker as in State=Hover (62:202).
//
// A profession's course (Trello #39, the cards in 236:3667): its own sticker (its «Стикер»: the
// farmers' courses have the wheat, their profession the leaf, so a profession's page doesn't
// repeat its hero's sticker on every card; the user, 11.12.2026), the degree in the bubble
// («II СТЕПЕН»), «150 учебни часа · 2026 г.» while it has no group, «по проект»
// under «Безплатно» when a project funds it, and «Запиши се» (it takes enrolments before its
// group is announced, as its page says).

type CourseCardProps = {
  course: SiteCourse
  headingLevel?: 'h2' | 'h3'
  className?: string
  /** The professions, where the page has them or the CMS isn't read (the dev pages). */
  professions?: Pick<Profession, 'id'>[]
}

export async function CourseCard({
  course,
  headingLevel: Heading = 'h3',
  className,
  professions,
}: CourseCardProps) {
  const t = await getTranslations()
  const state = courseState(course, startOfTodayInSofia())
  const group = state.group
  // The profession of a ЦПО or farmers' course: the published ones are a short cached list.
  const professionId =
    course.profession && typeof course.profession === 'object'
      ? course.profession.id
      : course.profession
  const profession =
    hasProfession(course.category) && professionId
      ? (professions ?? (await getProfessions())).find((candidate) => candidate.id === professionId)
      : undefined
  const level = levelText(course.levelFrom, course.levelTo)
  const bubble = profession
    ? course.degree && { number: course.degree, label: t('common.degree') }
    : level && {
        number: level,
        label: t(course.levelUnit === 'grade' ? 'common.grade' : 'common.level'),
      }
  const hours = profession ? course.hours?.total : undefined
  const enrols = state.enrolment === 'open' || awaitsGroup(course, state.status)
  const tags = courseTags(course, {
    audience: {
      students: t('courses.audience.students'),
      adults: t('courses.audience.adults'),
      companies: t('courses.audience.companies'),
    },
    format: { 'in-person': t('courses.format.inPerson'), online: t('courses.format.online') },
    voucher: t('courses.voucher'),
    foreigners: t('program.bulgarian.adults'),
    farmers: t('courses.audience.farmers'),
    cardTag: await cardTagWords([course]),
  })

  return (
    <article className={[styles.card, className].filter(Boolean).join(' ')}>
      <div className={styles.art}>
        <Halftone pattern="course-card" />
        <Sticker topic={course.topic} sizes="242px" className={styles.sticker} />
        {bubble && (
          <CountBubble
            size="small"
            number={bubble.number}
            label={bubble.label}
            className={styles.level}
          />
        )}
      </div>
      <div className={styles.content}>
        {tags.length > 0 && <p className={styles.tags}>{tags.join(' • ')}</p>}
        <Heading className={styles.title}>
          {course.slug ? (
            <Link href={routes.course(course.slug)} prefetch={false} className={styles.link}>
              {course.title}
            </Link>
          ) : (
            course.title
          )}
        </Heading>
        <p className={styles.start}>
          {state.status === 'none' ? (
            hours ? (
              t('course.profession.hoursYear', { hours, year: currentYear() })
            ) : (
              t('course.status.none')
            )
          ) : (
            <span className={styles.date} data-status={state.status}>
              {t(state.status === 'running' ? 'course.status.runningSince' : 'course.startsOn', {
                date: formatDateLong(group!.start),
              })}
            </span>
          )}
        </p>
        <div className={styles.foot}>
          {state.pricing === 'free' && (
            <p className={[styles.price, styles.ask].join(' ')}>
              {t('course.free')}
              {profession && course.fundedProject && (
                <span className={styles.note}>{t('course.profession.projectChip')}</span>
              )}
            </p>
          )}
          {state.price && state.pricing !== 'free' && (
            <p className={styles.price}>
              {formatPrice(state.price.price, state.price.currency)}
              {state.price.label && (
                <span className={styles.note}>{t(`course.priceLabel.${state.price.label}`)}</span>
              )}
            </p>
          )}
          {state.status === 'none' && state.pricing === 'none' && (
            <p className={[styles.price, styles.ask].join(' ')}>
              {t('course.askPrice')}
              <span className={styles.note}>{t('course.askPriceNote')}</span>
            </p>
          )}
          {course.slug && (
            <span aria-hidden="true" className={styles.enrol}>
              {enrols ? t('course.enrol') : t('course.inquire')}
            </span>
          )}
        </div>
      </div>
    </article>
  )
}
