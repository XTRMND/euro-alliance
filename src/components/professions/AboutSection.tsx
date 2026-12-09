import type { ReactNode } from 'react'
import { RevealOnScroll } from '@/components/visuals/RevealOnScroll'
import { aboutLayout } from '@/lib/professions'
import landing from '@/styles/landing.module.css'
import styles from './AboutSection.module.css'

// «За професията» / «За обучението» (575:5909 / 595:5481, 818:6341): the notebook beside the
// brochure, or either alone and centred. The layout is told, not counted: the reveal's hidden
// marker is a child too, so `:only-child` never matched a lone one (Trello #49). A profession's
// page and «Компютърно обучение» (a notebook alone, Trello #51) share it.

export function AboutSection({
  label,
  labelledBy,
  notebook,
  brochure,
}: {
  /** The section's name when no heading inside names it. */
  label?: string
  labelledBy?: string
  notebook?: ReactNode
  brochure?: ReactNode
}) {
  if (!notebook && !brochure) return null
  return (
    <section
      className={[styles.about, landing.revealItems].join(' ')}
      aria-label={labelledBy ? undefined : label}
      aria-labelledby={labelledBy}
      data-layout={aboutLayout(Boolean(notebook), Boolean(brochure))}
    >
      <RevealOnScroll />
      {notebook}
      {brochure}
    </section>
  )
}
