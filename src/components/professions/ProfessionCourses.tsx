import { CourseCard } from '@/components/cards/CourseCard'
import { CourseGrid } from '@/components/patterns/CourseGrid'
import { MissingCourseNote, NoUpcomingCourses } from '@/components/patterns/NoUpcomingCourses'
import { SectionHeading } from '@/components/patterns/SectionHeading'
import type { SiteCourse } from '@/lib/course-state'
import type { Profession } from '@/payload-types'
import styles from './ProfessionCourses.module.css'

// «Курсове за II степен през 2026 г.» (575:5589): the degree's courses as the site's Course card
// (62:229), as on every programme page. The frame had System cards when the page was built
// (v0.41.0); its update of 10.12.2026 (Trello #59, 575:5591) has Course cards and the dashed
// «Не намирате подходящ курс?» card, which takes what the cards leave of a row of four. A card
// shows the course's own sticker (not the hero's: the user, 11.12.2026), the degree in the bubble, its hours and the year until a group
// is announced, «по проект» under «Безплатно» and «Запиши се» (src/components/cards/CourseCard).
// What a System card listed besides (the description, the days, theory and practice, the
// document, what's included) is on the course's own page. Without courses in the degree, the
// empty state (Trello #50).

export function ProfessionCourses({
  id,
  title,
  courses,
  profession,
  inquiryHref,
}: {
  id: string
  title: string
  courses: SiteCourse[]
  profession: Pick<Profession, 'id'>
  /** The profession's «Запитване»: the empty state and the dashed card. */
  inquiryHref: string
}) {
  return (
    <section id={id} className={styles.section} aria-labelledby={`${id}-title`}>
      <SectionHeading title={title} id={`${id}-title`} />
      {courses.length === 0 ? (
        <NoUpcomingCourses notifyHref={inquiryHref} inquiryHref={inquiryHref} />
      ) : (
        <CourseGrid
          trailing={
            courses.length % 4 !== 0 ? <MissingCourseNote inquiryHref={inquiryHref} /> : undefined
          }
          cardsBefore={courses.length}
        >
          {courses.map((course) => (
            <CourseCard key={course.id} course={course} professions={[profession]} />
          ))}
        </CourseGrid>
      )}
    </section>
  )
}
