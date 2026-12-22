import { CourseNotice } from '@/components/courses/CourseNotice'
import { NotifyMe } from '@/components/notify/NotifyMe'
import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { CourseDetails } from '@/components/courses/CourseDetails'
import { CourseHero } from '@/components/courses/CourseHero'
import { WithLevelTest } from '@/components/level-test/LevelTestLink'
import { EnrolBar } from '@/components/courses/EnrolBar'
import { Button } from '@/components/ui/Button'
import { type CourseGroup, type SiteCourse, courseState } from '@/lib/course-state'
import { destinations } from '@/lib/destinations'
import { routes } from '@/lib/routes'
import type { Price } from '@/payload-types'
import styles from '../patterns/page.module.css'

// The course page's parts (PR 10) in every state of board 126:1940, with obviously fake courses
// (year 2099) that never reach the CMS. Development only: served with DEV_PAGES=true.

export const dynamic = 'force-dynamic'

export const metadata: Metadata = { title: 'Курс', robots: { index: false, follow: false } }

const today = '2099-01-01T00:00:00.000Z'

const group: CourseGroup = {
  id: 1,
  course: 1,
  updatedAt: '',
  createdAt: '',
  start: '2099-03-01T12:00:00.000Z',
  schedule: [{ days: ['tue', 'thu'], from: '10:00', to: '12:00' }],
  format: 'online',
  seats: 5,
}

const price: Price = {
  id: 1,
  course: 1,
  group: 1,
  price: 100,
  currency: 'EUR',
  label: 'promotion',
  updatedAt: '',
  createdAt: '',
}

const base: SiteCourse = {
  id: 1,
  title: 'Тестов курс B2',
  slug: 'testov-kurs-b2',
  category: 'languages',
  language: 'english',
  topic: 'english',
  audience: 'adults',
  format: 'online',
  levelFrom: 'B2',
  levelName: 'Тестово ниво',
  description: 'Тестово описание на курса в един ред.',
  duration: 'Тестов хорариум в два реда, за да се види пренасянето.',
  program: 'Тестова програма',
  document: 'Тестов документ',
  included: 'Тестово включено',
  groups: [group],
  prices: [price],
  updatedAt: '',
  createdAt: '',
}

const withGroup = (changes: Partial<CourseGroup>): SiteCourse => ({
  ...base,
  groups: [{ ...group, ...changes }],
})

const withPrice = (changes: Partial<Price>): SiteCourse => ({
  ...base,
  prices: [{ ...price, ...changes }],
})

const states: { name: string; course: SiteCourse }[] = [
  { name: 'Промоция', course: withPrice({ regularPrice: 120 }) },
  { name: 'Редовна цена', course: base },
  {
    name: 'С ваучер',
    course: { ...withPrice({ label: null }), voucherEligible: true },
  },
  { name: 'Малко места', course: withGroup({ seats: 2 }) },
  { name: 'Няма места', course: withGroup({ seats: 0 }) },
  { name: 'В ход', course: withGroup({ start: '2098-12-01T12:00:00.000Z' }) },
  { name: 'Няма насрочена дата', course: { ...base, groups: [] } },
  { name: 'Безплатно', course: { ...base, groups: [], free: true } },
  {
    name: 'Липсващи полета',
    course: {
      ...base,
      audience: null,
      program: null,
      included: null,
      prices: [],
      groups: [
        {
          ...group,
          id: 2,
          schedule: null,
          format: null,
          seats: null,
        },
      ],
    },
  },
]

const action = (course: SiteCourse) => {
  const state = courseState(course, today)
  const closed = state.enrolment === 'inquiry'
  // A full course has the «Уведоми ме» form in its stub (Trello #55); the fake course isn't in
  // the database, so sending it here ends in the form's error state.
  if (closed && state.status === 'upcoming' && state.seats === 0) {
    return <NotifyMe target={{ kind: 'course', slug: base.slug! }} layout="stack" />
  }
  return (
    <Button href={routes.enrol(base.slug!)} variant={closed ? 'secondary' : 'primary'}>
      {closed ? 'Запитване' : 'Запиши се'}
    </Button>
  )
}

export default function CourseStatesPage() {
  if (process.env.DEV_PAGES !== 'true') notFound()

  return (
    <>
      <CourseHero
        breadcrumb={[{ label: 'Курсове', href: routes.courses() }, { label: base.title }]}
        tags={['Възрастни', 'Онлайн']}
        title={base.title}
        level={base.levelFrom}
        levelLabel="Ниво"
        description={base.description}
        topic="english"
        enrol={action(base)}
        ask={
          <Button href={routes.enrol(base.slug!)} variant="link">
            Задай въпрос
          </Button>
        }
      />
      <div className={styles.page}>
        {states.map(({ name, course }) => (
          <section key={name} aria-label={name} className={styles.section}>
            <CourseDetails
              course={course}
              state={courseState(course, today)}
              participants={course.audience ? 'Възрастни' : undefined}
              format="Онлайн"
              levelCheckHref={destinations.certificates.href}
              action={action(course)}
            />
          </section>
        ))}
        {/* An adults' course whose programme has a free test (Trello #81): the link under the
            stub. The form's address is a fake one. */}
        <section aria-label="Тест за входно ниво" className={styles.section}>
          <WithLevelTest href="https://forms.gle/dev-test-form" language="english">
            <CourseDetails
              course={base}
              state={courseState(base, today)}
              participants="Възрастни"
              format="Онлайн"
              action={action(base)}
            />
          </WithLevelTest>
        </section>
        <section aria-label="Спрян с бележка" className={styles.section}>
          <CourseNotice
            id="uvedomi-me"
            title="В момента не се провежда"
            text="Курсът няма група тази година. Оставете имейл и ще ви уведомим, когато обявим следващата."
            topic="english"
            form={<NotifyMe target={{ kind: 'course', slug: base.slug! }} />}
            inquiry={
              <Button href={routes.enrol(base.slug!)} variant="link">
                Запитване
              </Button>
            }
          />
        </section>
      </div>
      <EnrolBar price="100 €" note="тестов етикет" action={action(base)} />
    </>
  )
}
