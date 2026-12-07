import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { CourseDetails } from '@/components/courses/CourseDetails'
import { CourseHero } from '@/components/courses/CourseHero'
import { EnrolBar } from '@/components/courses/EnrolBar'
import { ProfessionLink } from '@/components/courses/ProfessionLink'
import { SubjectsTable } from '@/components/courses/SubjectsTable'
import { Button } from '@/components/ui/Button'
import { type SiteCourse, courseState } from '@/lib/course-state'
import { routes } from '@/lib/routes'
import styles from '../patterns/page.module.css'

// A profession's course (Trello #27, 577:5834 / 579:5406): the parts the course page adds for it,
// with an obviously fake course that never reaches the CMS (CI's database has no courses).
// Development only: served with DEV_PAGES=true.

export const dynamic = 'force-dynamic'

export const metadata: Metadata = {
  title: 'Курс по професия',
  robots: { index: false, follow: false },
}

const today = '2099-01-01T00:00:00.000Z'

const course: SiteCourse = {
  id: 1,
  title: 'Тестов курс по тестова професия',
  slug: 'testov-kurs-po-profesia',
  category: 'vocational',
  topic: 'professional',
  format: 'in-person',
  free: true,
  description: 'Тестово описание на курса в един ред.',
  included: 'Тестово включено',
  groups: [],
  prices: [],
  updatedAt: '',
  createdAt: '',
}

const professionHref = routes.professions()
const subjects = [
  'Тестов предмет А',
  'Тестов предмет Б с по-дълго име, което се пренася',
  'Тестов предмет В',
]
const labels = {
  number: '№',
  subject: 'Предмет',
  hours: 'Часове',
  total: 'Общо',
  none: 'няма въведени часове',
}
const split = {
  theory: { hours: 60, label: 'Теория 60 ч.' },
  practice: { hours: 40, label: 'Практика 40 ч.' },
}

const enrol = (
  <Button href={routes.enrol(course.slug!)} variant="secondary">
    Запитване
  </Button>
)

export default function ProfessionCoursePage() {
  if (process.env.DEV_PAGES !== 'true') notFound()

  return (
    <>
      <CourseHero
        breadcrumb={[
          { label: 'Тестова професия', href: professionHref },
          { label: course.title, short: 'Курс 100 ч.' },
        ]}
        tags={['Част от професия', 'Присъствено', 'Безплатно']}
        title={course.title}
        levelLabel="Ниво"
        highlight="тестова професия"
        longTitle
        bubble={{ number: '100', label: 'ЧАСА' }}
        description={course.description}
        topic="professional"
        enrol={null}
        ask={
          <Button href={professionHref} variant="link">
            Кой може да участва
          </Button>
        }
      />
      <div className={styles.page}>
        <section aria-label="Билет" className={styles.section}>
          <CourseDetails
            course={course}
            state={courseState(course, today)}
            participants="тестови участници"
            format="Присъствено"
            action={enrol}
            profession={{
              hours: '100 учебни часа за 10 дни',
              theoryPractice: '60 / 40 учебни часа',
              conditions: { label: '3 условия за участие', href: professionHref },
              document: 'Тестов документ, II СПК (образец 0-00 на МОН)',
              profession: { label: 'Тестова професия (000000)', href: professionHref },
              priceChip: 'по проект',
              priceNote: 'Тестова бележка за финансирането',
            }}
          />
        </section>
        <section aria-label="Предмети с часове" className={styles.section}>
          <SubjectsTable
            id="subjects-hours"
            title="Учебна програма"
            lead="Предметите са общи за двата курса по професията."
            subjects={subjects.map((name, index) => ({ name, hours: [50, 30, 20][index] }))}
            total="100 учебни часа"
            split={split}
            labels={labels}
          />
        </section>
        <section aria-label="Предмети без часове" className={styles.section}>
          <SubjectsTable
            id="subjects-plain"
            title="Учебна програма без часове"
            subjects={subjects.map((name) => ({ name }))}
            total="100 учебни часа"
            split={split}
            labels={labels}
          />
        </section>
      </div>
      <ProfessionLink
        title="Още по професията"
        kicker="Професия · 000000 · II и III степен"
        name="Тестова професия"
        href={professionHref}
        text="Също по професията: «Друг тестов курс», 50 ч., удостоверение."
        cta="Към професията"
        topic="professional"
      />
      <EnrolBar price="Безплатно" note="по проект" action={enrol} />
    </>
  )
}
