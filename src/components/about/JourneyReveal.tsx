'use client'

import { useEffect, useRef } from 'react'

// The History journey's one-time motion (docs/motion.md § 12). Each milestone below the screen is
// marked `data-in="waiting"`, then `"shown"` the first time 30% of it is in view;
// HistoryJourney.module.css draws the line to it, pops its sticker in and fades its text up. A
// milestone already on screen, a browser without JavaScript and reduced motion get no motion:
// nothing is ever hidden for them.

export function JourneyReveal() {
  const marker = useRef<HTMLSpanElement>(null)

  useEffect(() => {
    const journey = marker.current?.parentElement
    if (!journey || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return

    const seen = new WeakSet<Element>()
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          const stop = entry.target as HTMLElement
          if (!seen.has(stop)) {
            seen.add(stop)
            // Hide it only if none of it is on screen yet.
            const { top, bottom, height } = entry.boundingClientRect
            if (height === 0 || bottom <= 0 || top >= window.innerHeight) {
              stop.dataset.in = 'waiting'
            } else observer.unobserve(stop)
          } else if (entry.isIntersecting) {
            stop.dataset.in = 'shown'
            observer.unobserve(stop)
          }
        }
      },
      { threshold: 0.3 },
    )
    journey.querySelectorAll('[data-stop]').forEach((stop) => observer.observe(stop))
    return () => observer.disconnect()
  }, [])

  return <span ref={marker} hidden />
}
