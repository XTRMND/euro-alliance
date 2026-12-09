import Link from 'next/link'
import { routes } from '@/lib/routes'
import styles from './CourseSystemList.module.css'
import { SystemCard, type SystemCardData } from './SystemCard'

// Courses as System cards (575:5589 / 576:5167, 818:6265 / 818:12126): one column on a phone, two
// to a row from 1024px, the cards of a row as tall as each other, and under each card the link to
// its course. A profession's degree and «Компютърно обучение» fill the cards their own way.

export type CourseSystemItem = {
  id: number | string
  title: string
  slug?: string | null
  system: SystemCardData
}

export function CourseSystemList({
  items,
  link,
  linkShort,
  hidden,
}: {
  items: CourseSystemItem[]
  /** «Виж курса: … →»: the full label, from 640px. */
  link: string
  /** «Виж курса →» on a phone. */
  linkShort: string
  hidden?: boolean
}) {
  return (
    <ul className={styles.grid} hidden={hidden}>
      {items.map((item) => (
        <li key={item.id} className={styles.item}>
          <SystemCard columns="one" system={item.system} />
          {item.slug && (
            <Link href={routes.course(item.slug)} prefetch={false} className={styles.link}>
              {/* One name for screen readers, whichever label shows. */}
              <span className={styles.long} aria-hidden="true">
                {link}
              </span>
              <span className={styles.short} aria-hidden="true">
                {linkShort}
              </span>
              <span className="sr-only">
                {link} {item.title}
              </span>
            </Link>
          )}
        </li>
      ))}
    </ul>
  )
}
