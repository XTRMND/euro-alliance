import { getTranslations } from 'next-intl/server'
import { JsonLd } from '@/components/seo/JsonLd'
import { courseListLd } from '@/lib/structured-data'
import { CourseCard } from '@/components/cards/CourseCard'
import { MissingCourseNote, NoUpcomingCourses } from '@/components/patterns/NoUpcomingCourses'
import { SectionHeading } from '@/components/patterns/SectionHeading'
import { CourseGrid } from '@/components/patterns/CourseGrid'
import { Button } from '@/components/ui/Button'
import { getListedCourses } from '@/lib/cms'
import {
  programCourseFilters,
  programInquiryHrefs,
  programListing,
  upcomingId,
} from '@/lib/programs'
import type { SiteCourse } from '@/lib/course-state'
import type { Program } from '@/payload-types'
import styles from './UpcomingCourses.module.css'
import landing from '@/styles/landing.module.css'
import { RevealOnScroll } from '@/components/visuals/RevealOnScroll'

// «Курсове по …» on a program page (130:1993, 236:3479): the program's published courses that
// are happening (src/lib/programs.ts) with their state, upcoming first, then running
// (src/lib/course-state.ts), and a link to them in the listing. Without such a course the section
// stays, with the «няма предстоящи курсове» empty state in place of the cards (820:12373, Trello
// #50: it used to disappear). The heading is the program's, or «Предстоящи курсове» when it has
// none. Translations has no courses, so no section. An odd number of cards gets the dashed «Не
// намирате подходящ курс?» card to complete the last row. «Компютърно обучение» (895:1341, Trello
// #56) has the programme's lead under the heading, and with `fill` the dashed card takes whatever
// the cards leave of a row of four (two cards and the card across the other half).

export type Upcoming = { courses: SiteCourse[]; listing: string | null; shown: boolean }

export async function loadUpcoming(program: Program): Promise<Upcoming> {
  const listing = programListing(program)
  if (program.type === 'translations') return { courses: [], listing, shown: false }
  const { docs } = await getListedCourses(programCourseFilters(program))
  // `shown`: there are cards to link to (the hero's «Виж курсовете» goes to the listing otherwise).
  return { courses: docs, listing, shown: docs.length > 0 }
}

export async function UpcomingCourses({
  program,
  upcoming,
  fill = false,
}: {
  program: Program
  upcoming: Upcoming
  /** The dashed card after any number of cards that doesn't fill a row of four. */
  fill?: boolean
}) {
  if (program.type === 'translations') return null
  const t = await getTranslations('noUpcoming')
  const hrefs = programInquiryHrefs(program)
  const list = courseListLd(upcoming.courses)
  return (
    <section
      id={upcomingId}
      className={[styles.upcoming, landing.revealItems].join(' ')}
      aria-labelledby={`${upcomingId}-title`}
    >
      {list && <JsonLd data={list} />}
      <RevealOnScroll />
      <SectionHeading
        id={`${upcomingId}-title`}
        title={program.upcoming?.heading ?? t('heading')}
        lead={program.upcoming?.lead}
      />
      {upcoming.courses.length > 0 ? (
        <CourseGrid
          trailing={
            upcoming.courses.length % (fill ? 4 : 2) !== 0 ? (
              <MissingCourseNote inquiryHref={hrefs.inquiry} />
            ) : undefined
          }
          cardsBefore={upcoming.courses.length}
        >
          {upcoming.courses.map((course) => (
            <CourseCard key={course.id} course={course} />
          ))}
        </CourseGrid>
      ) : (
        <NoUpcomingCourses
          notifyHref={hrefs.notify}
          inquiryHref={hrefs.inquiry}
          notify={{ kind: 'program', id: program.id }}
        />
      )}
      {upcoming.courses.length > 0 && program.upcoming?.linkLabel && upcoming.listing && (
        <Button href={upcoming.listing} variant="link" className={styles.all}>
          {program.upcoming.linkLabel}
        </Button>
      )}
    </section>
  )
}
