import Link from 'next/link'
import styles from './AudienceTabs.module.css'

// Audience tabs (129:321): the language's adults and students pages, or a profession's degrees
// (?stepen=ii). They're links (each tab is its own URL); the current one is marked. Hidden with one
// tab (Russian; a profession with one degree). `scroll={false}` keeps the page where it is.

type AudienceTabsProps = {
  label: string
  tabs: { label: string; href: string; current: boolean }[]
  scroll?: boolean
}

export function AudienceTabs({ label, tabs, scroll }: AudienceTabsProps) {
  if (tabs.length < 2) return null
  return (
    <nav aria-label={label} className={styles.tabs}>
      {tabs.map((tab) => (
        <Link
          key={tab.href}
          href={tab.href}
          prefetch={false}
          scroll={scroll}
          aria-current={tab.current ? 'page' : undefined}
          className={styles.tab}
        >
          {tab.label}
        </Link>
      ))}
    </nav>
  )
}
