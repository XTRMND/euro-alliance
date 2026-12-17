'use client'

import type { ReactNode } from 'react'
import { ScrollArrows } from '@/components/patterns/ScrollArrows'
import { useScrollRow } from '@/components/patterns/useScrollRow'
import { Button } from '@/components/ui/Button'
import styles from './CourseCarousel.module.css'
import landing from '@/styles/landing.module.css'
import { RevealOnScroll } from '@/components/visuals/RevealOnScroll'

// «Подобни курсове» (81:1359 / 117:1154): a row of Course cards that scrolls sideways, with ‹ ›
// buttons from 768px (in-page actions, so buttons) and swiping below. A button is disabled at
// its end of the row.

type CourseCarouselProps = {
  title: string
  all: { href: string; label: string }
  labels: { previous: string; next: string }
  cards: ReactNode[]
}

export function CourseCarousel({ title, all, labels, cards }: CourseCarouselProps) {
  const { ref: row, edges, step } = useScrollRow<HTMLUListElement>()

  return (
    <section
      className={[styles.section, landing.revealItems].join(' ')}
      aria-labelledby="related-title"
    >
      <RevealOnScroll />
      <div className={styles.inner}>
        <div className={styles.head}>
          <h2 id="related-title" className={styles.title}>
            {title}
          </h2>
          <div className={styles.controls}>
            <Button href={all.href} variant="link">
              {all.label}
            </Button>
            <ScrollArrows labels={labels} edges={edges} step={step} />
          </div>
        </div>
        <ul ref={row} className={styles.row}>
          {cards.map((card, i) => (
            <li key={i} className={styles.item}>
              {card}
            </li>
          ))}
        </ul>
      </div>
    </section>
  )
}
