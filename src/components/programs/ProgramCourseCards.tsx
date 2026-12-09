import { getTranslations } from 'next-intl/server'
import { NoUpcomingCourses } from '@/components/patterns/NoUpcomingCourses'
import { SectionHeading } from '@/components/patterns/SectionHeading'
import { RevealOnScroll } from '@/components/visuals/RevealOnScroll'
import { durationHours, programInquiryHrefs, upcomingId } from '@/lib/programs'
import type { Program } from '@/payload-types'
import landing from '@/styles/landing.module.css'
import { CourseSystemList } from './CourseSystemList'
import styles from './ProgramCourseCards.module.css'
import type { Upcoming } from './UpcomingCourses'

// «Предстоящи курсове» on «Компютърно обучение» (818:6263 / 818:12124, Trello #51): the
// programme's courses as the profession page's System cards, two to a row. Everything on a card is
// the course's: its title, «Програма …» from its programme, its level, hours and form as the
// rows, the hours in the bubble, and for a voucher course the «Цифрова компетентност · с ваучер»
// chip and the navy «С ваучер» strip. An empty field leaves its line out. The lead is the
// programme's. Without a course: the «няма предстоящи курсове» empty state (Trello #50).

export async function ProgramCourseCards({
  program,
  upcoming,
}: {
  program: Program
  upcoming: Upcoming
}) {
  const [t, tEmpty, tHours] = await Promise.all([
    getTranslations('computerCourses'),
    getTranslations('noUpcoming'),
    getTranslations('profession.courses'),
  ])
  const hrefs = programInquiryHrefs(program)
  const { courses } = upcoming
  return (
    <section
      id={upcomingId}
      className={[styles.section, landing.revealItems].join(' ')}
      aria-labelledby={`${upcomingId}-title`}
    >
      <RevealOnScroll />
      <SectionHeading
        id={`${upcomingId}-title`}
        title={program.upcoming?.heading ?? tEmpty('heading')}
        lead={program.upcoming?.lead}
      />
      {courses.length > 0 ? (
        <CourseSystemList
          link={t('link')}
          linkShort={t('link')}
          items={courses.map((course) => {
            const hours = durationHours(course.duration)
            const format =
              course.format === 'online' || course.format === 'in-person'
                ? t(`format.${course.format}`)
                : null
            return {
              id: course.id,
              title: course.title,
              slug: course.slug,
              system: {
                name: course.title,
                kicker: course.voucherEligible ? t('chip') : null,
                count: hours ? String(hours) : null,
                countLabel: hours ? tHours('hours', { count: hours }) : null,
                description: course.program ? t('programme', { program: course.program }) : null,
                levels: [course.levelName, course.duration, format]
                  .filter((level): level is string => Boolean(level))
                  .map((level) => ({ level })),
                strip: course.voucherEligible
                  ? { label: t('strip.label'), note: t('strip.note') }
                  : undefined,
              },
            }
          })}
        />
      ) : (
        <NoUpcomingCourses notifyHref={hrefs.notify} inquiryHref={hrefs.inquiry} />
      )}
    </section>
  )
}
