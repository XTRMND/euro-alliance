import { getTranslations } from 'next-intl/server'
import { SectionHeading } from '@/components/patterns/SectionHeading'
import { CourseSystemList } from '@/components/programs/CourseSystemList'
import { courseDocument, documentWord } from '@/lib/profession-page'
import { routes, topicValues } from '@/lib/routes'
import type { Course } from '@/payload-types'
import styles from './ProfessionCourses.module.css'
import { NoUpcomingCourses } from '@/components/patterns/NoUpcomingCourses'

// «Курсове за II степен през 2026 г.» (575:5589 / 576:5167): the degree's courses as System cards,
// two to a row from 1024px (CourseSystemList). Everything on a card comes from the course: the chip from its document
// and scope, the bubble from its hours, the rows from its days and format, theory and practice,
// and its document with the form number; the navy strip says what's included when it's free. A
// link under each card goes to the course. Figma's lead («… се въвеждат в CMS …») is a note for
// editors, not for visitors: left out.

export type ProfessionCourse = Pick<
  Course,
  | 'id'
  | 'title'
  | 'slug'
  | 'description'
  | 'scope'
  | 'document'
  | 'formNumber'
  | 'degree'
  | 'hours'
  | 'format'
  | 'free'
  | 'included'
>

export async function ProfessionCourses({
  id,
  title,
  courses,
  fullHours,
}: {
  id: string
  title: string
  courses: ProfessionCourse[]
  /** The whole profession's hours in this degree: a shorter part shows «50 от 100 ч.». */
  fullHours?: number | null
}) {
  const t = await getTranslations('profession.courses')
  return (
    <section id={id} className={styles.section} aria-labelledby={`${id}-title`}>
      <SectionHeading title={title} id={`${id}-title`} className={styles.heading} />
      {courses.length === 0 && (
        <NoUpcomingCourses
          notifyHref={routes.contact(topicValues.course)}
          inquiryHref={routes.contact(topicValues.course)}
        />
      )}
      <CourseSystemList
        hidden={courses.length === 0}
        link={t('link')}
        linkShort={t('linkShort')}
        items={courses.map((course) => {
          const document = courseDocument(course)
          const hours = course.hours ?? {}
          const format =
            course.format === 'online'
              ? t('online')
              : course.format === 'in-person'
                ? t('inPerson')
                : null
          const ofFull =
            course.scope === 'part' && fullHours && hours.total && hours.total < fullHours
              ? t('ofFull', { hours: hours.total, full: fullHours })
              : null
          const daysLine = [ofFull, hours.days ? t('days', { days: hours.days }) : null, format]
            .filter(Boolean)
            .join(', ')
          const levels = [
            daysLine && { level: daysLine.charAt(0).toUpperCase() + daysLine.slice(1) },
            hours.theory != null &&
              hours.practice != null && {
                level: t('theoryPractice', { theory: hours.theory, practice: hours.practice }),
              },
            document && {
              level: t('document', {
                document: documentWord(document).toLowerCase(),
                degree: course.degree ?? '',
                form: course.formNumber?.trim() || 'none',
              }),
            },
          ].filter(Boolean) as { level: string }[]
          return {
            id: course.id,
            title: course.title,
            slug: course.slug,
            system: {
              name: course.title,
              kicker:
                document && (course.scope === 'part' || course.scope === 'whole')
                  ? t('chip', { document: documentWord(document), scope: course.scope })
                  : null,
              count: hours.total ? String(hours.total) : null,
              countLabel: hours.total ? t('hours', { count: hours.total }) : null,
              description: course.description ?? null,
              levels,
              strip:
                course.free && course.included
                  ? { label: t('free'), note: course.included }
                  : undefined,
            },
          }
        })}
      />
    </section>
  )
}
