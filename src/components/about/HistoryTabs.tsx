'use client'

import {
  type CSSProperties,
  type KeyboardEvent,
  type ReactNode,
  useEffect,
  useId,
  useRef,
  useState,
} from 'react'
import { ArrowIcon } from '@/components/ui/ArrowIcon'
import styles from './HistoryTabs.module.css'

// About › История as year tabs (190:2742 / 210:2520, Trello #40): the years on a thin rail, a real
// tablist (arrow keys, Home and End move between the years and select them), and the selected
// year's milestone: its picture on the halftone panel, the big year, the year's events, ← / →
// and «02 / 04». The server renders the first year selected, so nothing moves when the page
// hydrates. Without scripts (`@media (scripting: none)`) the rail and the arrows are hidden and
// every year is listed. Each panel has its own arrows; pressing one keeps the focus on the same
// arrow in the next panel (or the other one, at either end), so it isn't lost with the old panel.

export type HistoryYear = {
  year: string
  /** Under the year on the rail (from 768px): the year's event titles. */
  caption: string
  events: { title: string; text?: string | null }[]
  /** The milestone's picture, rendered by the page (a scan or a tinted photo). */
  picture?: ReactNode
  /** «Година 2 от 4», for screen readers beside the visible «02 / 04». */
  position: string
}

type HistoryTabsProps = {
  years: HistoryYear[]
  labels: {
    /** The tablist's name. */
    tablist: string
    previous: string
    next: string
  }
}

const pad = (n: number) => String(n).padStart(2, '0')

export function HistoryTabs({ years, labels }: HistoryTabsProps) {
  const id = useId()
  const [selected, setSelected] = useState(0)
  const tabs = useRef<(HTMLButtonElement | null)[]>([])
  const panels = useRef<(HTMLDivElement | null)[]>([])
  const arrowFocus = useRef<'previous' | 'next' | null>(null)
  const count = years.length

  useEffect(() => {
    const side = arrowFocus.current
    if (!side) return
    arrowFocus.current = null
    const panel = panels.current[selected]
    const arrow = (name: string) =>
      panel?.querySelector<HTMLButtonElement>(`[data-arrow="${name}"]:not(:disabled)`)
    ;(arrow(side) ?? arrow(side === 'next' ? 'previous' : 'next'))?.focus()
  }, [selected])

  const step = (index: number, side: 'previous' | 'next') => {
    arrowFocus.current = side
    select(index)
  }

  const select = (index: number, focus = false) => {
    const next = Math.max(0, Math.min(count - 1, index))
    setSelected(next)
    if (focus) tabs.current[next]?.focus()
  }

  const onKeyDown = (event: KeyboardEvent) => {
    const next = {
      ArrowRight: (selected + 1) % count,
      ArrowLeft: (selected - 1 + count) % count,
      Home: 0,
      End: count - 1,
    }[event.key]
    if (next === undefined) return
    event.preventDefault()
    select(next, true)
  }

  return (
    <div className={styles.history}>
      <div
        role="tablist"
        aria-label={labels.tablist}
        className={styles.rail}
        style={{ '--years': count } as CSSProperties}
        onKeyDown={onKeyDown}
      >
        {years.map((year, i) => (
          <button
            key={year.year}
            ref={(element) => {
              tabs.current[i] = element
            }}
            type="button"
            role="tab"
            id={`${id}-tab-${i}`}
            aria-selected={i === selected}
            aria-controls={`${id}-panel-${i}`}
            tabIndex={i === selected ? 0 : -1}
            className={styles.tab}
            onClick={() => select(i)}
          >
            <span className={styles.tabYear}>{year.year}</span>
            {year.caption && <span className={styles.tabCaption}>{year.caption}</span>}
            <span className={styles.marker} aria-hidden="true" />
          </button>
        ))}
      </div>

      {years.map((year, i) => (
        <div
          key={year.year}
          ref={(element) => {
            panels.current[i] = element
          }}
          role="tabpanel"
          id={`${id}-panel-${i}`}
          aria-labelledby={`${id}-tab-${i}`}
          className={[
            styles.panel,
            year.picture ? styles.withPicture : '',
            i === selected ? '' : styles.inactive,
          ]
            .filter(Boolean)
            .join(' ')}
        >
          {year.picture && <div className={styles.stage}>{year.picture}</div>}
          <div className={styles.copy}>
            <p className={styles.year}>{year.year}</p>
            <ul className={styles.events}>
              {year.events.map((event, j) => (
                <li key={j} className={styles.event}>
                  <h3 className={styles.eventTitle}>{event.title}</h3>
                  {event.text && <p className={styles.eventText}>{event.text}</p>}
                </li>
              ))}
            </ul>
            {count > 1 && (
              <div className={styles.nav}>
                <button
                  type="button"
                  className={[styles.arrow, styles.previous].join(' ')}
                  aria-label={labels.previous}
                  data-arrow="previous"
                  disabled={i === 0}
                  onClick={() => step(i - 1, 'previous')}
                >
                  <ArrowIcon direction="left" />
                </button>
                <button
                  type="button"
                  className={[styles.arrow, styles.next].join(' ')}
                  aria-label={labels.next}
                  data-arrow="next"
                  disabled={i === count - 1}
                  onClick={() => step(i + 1, 'next')}
                >
                  <ArrowIcon />
                </button>
                <p className={styles.position}>
                  <span aria-hidden="true">
                    {pad(i + 1)} / {pad(count)}
                  </span>
                  <span className="sr-only">{year.position}</span>
                </p>
              </div>
            )}
          </div>
        </div>
      ))}
    </div>
  )
}
