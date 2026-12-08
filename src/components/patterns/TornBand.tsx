import type { ReactNode } from 'react'
import styles from './TornBand.module.css'

// The navy torn-paper band (575:5608): brand/primary-strong from edge to edge, with the paper's
// torn edge over its top and under its bottom (the header's tile). «Финансиране» on a profession's
// page and «Цена по оферта» on Translations (800:513) are this band with their own content.

type TornBandProps = {
  id?: string
  labelledBy?: string
  className?: string
  children: ReactNode
}

export function TornBand({ id, labelledBy, className, children }: TornBandProps) {
  return (
    <section
      id={id}
      className={[styles.band, className].filter(Boolean).join(' ')}
      aria-labelledby={labelledBy}
    >
      {children}
    </section>
  )
}
