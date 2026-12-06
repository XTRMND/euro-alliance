'use client'

import { useEffect, useRef, useState } from 'react'
import styles from './AboutSubnav.module.css'

// About subnav (189:349): the page's sections as in-page links. The section in view is Active
// (navy, a sand underline), «История» before any scroll as in Figma. A scroller on a phone, the
// active item kept in view. Not sticky (Figma). Hover and focus get the active underline. On the
// Projects page (Trello #37) the items link to About's sections, «Проекти» marked as the page.

type AboutSubnavProps = {
  label: string
  /** `href` for an item on another page; in-page (#id) otherwise. */
  items: { id: string; label: string; href?: string }[]
  /** The item that is this page: active, and no scroll tracking. */
  current?: string
}

export function AboutSubnav({ label, items, current }: AboutSubnavProps) {
  const [active, setActive] = useState(current ?? items[0]?.id)
  const list = useRef<HTMLUListElement>(null)

  // This page's item, last in the row, starts in view on a phone (the row scrolls, not the page).
  useEffect(() => {
    const row = list.current
    const item = row?.querySelector<HTMLElement>('[aria-current="page"]')
    if (!row || !item) return
    const past = item.getBoundingClientRect().right - row.getBoundingClientRect().right
    if (past > 0) row.scrollLeft += past + 24
  }, [current])

  useEffect(() => {
    if (current) return
    const update = () => {
      let current = items[0]?.id
      for (const item of items) {
        const section = document.getElementById(item.id)
        if (section && section.getBoundingClientRect().top < window.innerHeight * 0.35) {
          current = item.id
        }
      }
      setActive(current)
    }
    update()
    window.addEventListener('scroll', update, { passive: true })
    return () => window.removeEventListener('scroll', update)
  }, [items, current])

  return (
    <nav aria-label={label} className={styles.subnav}>
      <ul ref={list} className={styles.items}>
        {items.map((item) => (
          <li key={item.id}>
            <a
              href={item.href ?? `#${item.id}`}
              className={styles.item}
              aria-current={item.id === active ? (current ? 'page' : 'true') : undefined}
              data-label={item.label}
            >
              {item.label}
            </a>
          </li>
        ))}
      </ul>
    </nav>
  )
}
