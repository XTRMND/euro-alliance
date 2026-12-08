'use client'

import { type CSSProperties, type ReactNode, useCallback, useEffect, useRef, useState } from 'react'
import { ArrowIcon } from '@/components/ui/ArrowIcon'
import styles from './ProjectCarousel.module.css'
import { RevealOnScroll } from '@/components/visuals/RevealOnScroll'
import landing from '@/styles/landing.module.css'

// A Projects page carousel (600:6330 «Текущи», 600:6423 «Приключили»; mobile 602:5811): the
// heading with the count, then the cards in a row that scrolls sideways and snaps. Desktop shows
// two cards and a peek of the next; a phone one and a peek. The arrows (from 768px) and the
// progress («01–02 / 04») show only when the cards don't all fit. The arrows are buttons
// (in-page actions); an arrow at its end of the row is the outlined, disabled one.

type ProjectCarouselProps = {
  id: string
  heading: ReactNode
  count: string
  /** `progress` with {from}, {to} and {total}: «Показани проекти {from}–{to} от {total}». */
  labels: { previous: string; next: string; progress: string }
  cards: ReactNode[]
}

type View = { overflow: boolean; start: boolean; end: boolean; first: number; last: number }

const pad = (n: number) => String(n).padStart(2, '0')

export function ProjectCarousel({ id, heading, count, labels, cards }: ProjectCarouselProps) {
  const row = useRef<HTMLUListElement>(null)
  const [view, setView] = useState<View>({
    overflow: false,
    start: true,
    end: false,
    first: 0,
    last: Math.min(cards.length, 2) - 1,
  })

  const update = useCallback(() => {
    const element = row.current
    if (!element) return
    const box = element.getBoundingClientRect()
    // A card counts as shown when most of it is in view.
    const shown = [...element.children].flatMap((item, i) => {
      const rect = item.getBoundingClientRect()
      const visible = Math.min(rect.right, box.right) - Math.max(rect.left, box.left)
      return visible >= rect.width * 0.6 ? [i] : []
    })
    setView({
      overflow: element.scrollWidth > element.clientWidth + 1,
      start: element.scrollLeft <= 1,
      end: element.scrollLeft + element.clientWidth >= element.scrollWidth - 1,
      first: shown[0] ?? 0,
      last: shown.at(-1) ?? 0,
    })
  }, [])

  useEffect(() => {
    update()
    const element = row.current
    element?.addEventListener('scroll', update, { passive: true })
    window.addEventListener('resize', update)
    return () => {
      element?.removeEventListener('scroll', update)
      window.removeEventListener('resize', update)
    }
  }, [update])

  const step = (direction: 1 | -1) => {
    const element = row.current
    const card = element?.querySelector('li')
    if (!element || !card) return
    const gap = parseFloat(getComputedStyle(element).columnGap) || 0
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    element.scrollBy({
      left: direction * (card.getBoundingClientRect().width + gap),
      behavior: reduce ? 'auto' : 'smooth',
    })
  }

  const total = cards.length
  const range =
    view.first === view.last ? pad(view.first + 1) : `${pad(view.first + 1)}–${pad(view.last + 1)}`

  return (
    <section id={id} className={styles.section} aria-labelledby={`${id}-title`}>
      <div className={[styles.inner, landing.revealItems].join(' ')}>
        <RevealOnScroll />
        <div className={styles.head}>
          {heading}
          <div className={styles.controls}>
            <p className={styles.count}>{count}</p>
            {view.overflow && (
              <div className={styles.arrows}>
                <button
                  type="button"
                  className={styles.arrow}
                  aria-label={labels.previous}
                  aria-controls={`${id}-row`}
                  disabled={view.start}
                  onClick={() => step(-1)}
                >
                  <ArrowIcon direction="left" />
                </button>
                <button
                  type="button"
                  className={styles.arrow}
                  aria-label={labels.next}
                  aria-controls={`${id}-row`}
                  disabled={view.end}
                  onClick={() => step(1)}
                >
                  <ArrowIcon />
                </button>
              </div>
            )}
          </div>
        </div>
        <ul id={`${id}-row`} ref={row} className={styles.row}>
          {cards.map((card, i) => (
            <li key={i} className={styles.item}>
              {card}
            </li>
          ))}
        </ul>
        {view.overflow && (
          <div className={styles.progress}>
            <p className={styles.range}>
              <span aria-hidden="true">
                {range} / {pad(total)}
              </span>
              <span className="sr-only">
                {labels.progress
                  .replace('{from}', String(view.first + 1))
                  .replace('{to}', String(view.last + 1))
                  .replace('{total}', String(total))}
              </span>
            </p>
            <span className={styles.bar} aria-hidden="true">
              <span
                className={styles.shown}
                style={
                  {
                    '--from': view.first / total,
                    '--share': (view.last - view.first + 1) / total,
                  } as CSSProperties
                }
              />
            </span>
          </div>
        )}
      </div>
    </section>
  )
}
