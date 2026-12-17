'use client'

import { useCallback, useEffect, useRef, useState } from 'react'

// A row of cards that scrolls sideways (the course page's «Подобни курсове», the homepage's
// «Предстоящи курсове»): whether it sits at its start or its end, for the ‹ › buttons, and a step
// of one card. Until the page's script has measured the row, `fits` says whether to take it for
// one that doesn't scroll (both edges reached) or for one that does (› usable).

export function useScrollRow<T extends HTMLElement>({ fits = false }: { fits?: boolean } = {}) {
  const ref = useRef<T>(null)
  const [edges, setEdges] = useState({ start: true, end: fits })

  const update = useCallback(() => {
    const element = ref.current
    if (!element) return
    setEdges({
      start: element.scrollLeft <= 1,
      end: element.scrollLeft + element.clientWidth >= element.scrollWidth - 1,
    })
  }, [])

  useEffect(() => {
    const element = ref.current
    if (!element) return
    update()
    element.addEventListener('scroll', update, { passive: true })
    const resize = new ResizeObserver(update)
    resize.observe(element)
    return () => {
      element.removeEventListener('scroll', update)
      resize.disconnect()
    }
  }, [update])

  const step = (direction: 1 | -1) => {
    const element = ref.current
    const card = element?.querySelector('li')
    if (!element || !card) return
    const gap = parseFloat(getComputedStyle(element).columnGap) || 0
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    element.scrollBy({
      left: direction * (card.getBoundingClientRect().width + gap),
      behavior: reduce ? 'auto' : 'smooth',
    })
  }

  return { ref, edges, step, update }
}
