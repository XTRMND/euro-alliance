import type { Payload } from 'payload'
import { degrees } from '@/lib/professions'
import styles from './profession-courses.module.css'

// The professions list's «Курсове» column (Trello #27): each profession's courses grouped by
// degree, with «Цяла» / «Част» and the hours. Drafts count: the list is the staff's.

type Props = { payload: Payload; rowData?: { id?: number | string } }

export async function ProfessionCoursesCell({ payload, rowData }: Props) {
  if (!rowData?.id) return null
  const { docs } = await payload.find({
    collection: 'courses',
    where: { profession: { equals: rowData.id } },
    draft: true,
    depth: 0,
    limit: 100,
    sort: 'title',
    select: { title: true, degree: true, scope: true, hours: true },
  })
  if (!docs.length) return <span className={styles.none}>—</span>

  const byDegree = degrees
    .map((degree) => ({ degree, courses: docs.filter((course) => course.degree === degree) }))
    .filter((group) => group.courses.length)
  const without = docs.filter((course) => !course.degree)

  return (
    <ul className={styles.list}>
      {byDegree.map(({ degree, courses }) =>
        courses.map((course, index) => (
          <li key={course.id} className={styles.row}>
            <span className={styles.degree}>{index === 0 ? `${degree} ст.` : ''}</span>
            <span className={styles.title}>{course.title}</span>
            {course.scope ? (
              <span className={styles.pill}>{course.scope === 'whole' ? 'Цяла' : 'Част'}</span>
            ) : null}
            {course.hours?.total ? (
              <span className={styles.hours}>{course.hours.total} ч.</span>
            ) : null}
          </li>
        )),
      )}
      {without.map((course) => (
        <li key={course.id} className={styles.row}>
          <span className={styles.degree}>—</span>
          <span className={styles.title}>{course.title}</span>
        </li>
      ))}
    </ul>
  )
}
