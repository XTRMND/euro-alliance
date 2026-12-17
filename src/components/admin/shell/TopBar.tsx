'use client'

import { Link, useLocale, useStepNav } from '@payloadcms/ui'
import { usePathname } from 'next/navigation'
import { useEffect, useRef, useState } from 'react'
import { lostFrom } from '@/lib/admin-nav'
import { useNavDrawer } from './NavDrawer'
import styles from './shell.module.css'

// «Admin / Top bar» (354:83) and the hairline sub-nav under it («Admin / Sub-nav tab», 354:58):
// where you are in the menu, a link to the site and the account. Below 1024px it starts with
// «Меню», which opens the sidebar as a drawer, with the count of new inquiries the sidebar shows.
// On a phone the path keeps its last two steps and «Виж сайта» its icon. No БГ / EN switch (the user,
// 12.11.2026): the content is edited in Bulgarian until the English site is built.

type Crumb = { label: string; href?: string }

type TopBarProps = {
  trail: Crumb[]
  onDocument: boolean
  siblings: { key: string; label: string; href?: string }[]
  activeKey?: string
  siteUrl: string
  accountUrl: string
  logoutUrl: string
  userName: string
  adminRoute: string
  newInquiries: number
}

const localeLabels: Record<string, string> = { bg: 'БГ', en: 'EN' }

/** «ЕА» from «Евро Алианс», «SH» from «shots@…». */
const initials = (name: string) => {
  const words = name
    .split('@')[0]
    .split(/[\s._-]+/)
    .filter(Boolean)
  const letters = words.length > 1 ? words[0][0] + words[1][0] : (words[0] ?? '').slice(0, 2)
  return letters.toUpperCase()
}

export function TopBar({
  trail,
  onDocument,
  siblings,
  activeKey,
  siteUrl,
  accountUrl,
  logoutUrl,
  userName,
  adminRoute,
  newInquiries,
}: TopBarProps) {
  const { open: menuOpen, setOpen: setMenuOpen, button: menuButton } = useNavDrawer()
  const { stepNav } = useStepNav()
  const locale = useLocale()
  // Right after signing in the content language isn't set yet: Bulgarian, the default.
  const code = locale?.code ?? 'bg'

  // The breadcrumb: the menu's path to this screen («Съдържание» before a first-level item), and
  // on a document's screen the document's own title last (Payload's step nav knows it).
  const last = stepNav.at(-1)?.label
  const title = onDocument && typeof last === 'string' ? last : undefined
  // «Съдържание / Цени» for a first-level screen; «Новини / Ден на …» for its documents.
  const path: Crumb[] = trail.length === 1 && !title ? [{ label: 'Съдържание' }, ...trail] : trail
  // On the admin's 404 the path says so, not «Табло».
  const lost = lostFrom(activeKey, usePathname(), adminRoute)
  const crumbs = lost
    ? [{ label: 'Съдържание' }, { label: 'Страницата не е намерена' }]
    : title
      ? [...path, { label: title }]
      : path
  const current = crumbs.at(-1)

  return (
    <div className={styles.top} data-admin="top">
      {/* How tall the bar is with its sub-nav (for the screens that fill the height under it), and
          the content language's badge beside localized fields («БГ»). */}
      <style>{`:root{--admin-top:${siblings.length > 1 ? 108 : 64}px;--admin-locale:"${
        localeLabels[code] ?? code.toUpperCase()
      }"}`}</style>
      {/* Not a <header>: a list's own header is the screen's banner. */}
      <div className={styles.bar}>
        <button
          ref={menuButton}
          type="button"
          className={styles.menuButton}
          aria-expanded={menuOpen}
          aria-controls="admin-nav"
          onClick={() => setMenuOpen(true)}
        >
          <svg width="20" height="20" viewBox="0 0 20 20" aria-hidden="true">
            <path
              d="M3 5.5h14M3 10h14M3 14.5h14"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.75"
              strokeLinecap="round"
            />
          </svg>
          Меню
          {newInquiries > 0 && (
            <span className={styles.badge}>
              {newInquiries}
              <span className={styles.srOnly}> нови запитвания</span>
            </span>
          )}
        </button>
        <nav className={styles.crumbs} aria-label="Път">
          {crumbs.slice(0, -1).map((crumb, index) => (
            <span key={`${crumb.label}-${index}`} className={styles.crumb}>
              {crumb.href && title && index === crumbs.length - 2 ? (
                <Link href={crumb.href}>{crumb.label}</Link>
              ) : (
                <span>{crumb.label}</span>
              )}
              <span aria-hidden="true">/</span>
            </span>
          ))}
          {current && (
            <span className={styles.current} aria-current="page">
              {current.label}
            </span>
          )}
        </nav>

        <a href={siteUrl} target="_blank" rel="noopener" className={styles.site}>
          <span className={styles.siteLabel}>Виж сайта</span>
          <span className={styles.srOnly}> (в нов прозорец)</span>
          <svg width="14" height="14" viewBox="0 0 14 14" aria-hidden="true">
            <path
              d="M5.5 2.5h-3v9h9v-3M8 2.5h3.5V6M11.5 2.5 6.5 7.5"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.5"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        </a>

        <AccountMenu
          initials={initials(userName)}
          name={userName}
          accountUrl={accountUrl}
          logoutUrl={logoutUrl}
        />
      </div>

      {siblings.length > 1 && (
        <nav className={styles.subnav} aria-label="Раздел">
          {siblings.map((item) => (
            <Link
              key={item.key}
              href={item.href ?? '#'}
              className={styles.tab}
              aria-current={item.key === activeKey ? 'page' : undefined}
            >
              {item.label}
            </Link>
          ))}
        </nav>
      )}
    </div>
  )
}

/** The avatar with the account's menu: the profile and «Изход». */
function AccountMenu({
  initials,
  name,
  accountUrl,
  logoutUrl,
}: {
  initials: string
  name: string
  accountUrl: string
  logoutUrl: string
}) {
  const [open, setOpen] = useState(false)
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (!open) return
    const close = (event: Event) => {
      if (
        event instanceof KeyboardEvent
          ? event.key === 'Escape'
          : !ref.current?.contains(event.target as Node)
      )
        setOpen(false)
    }
    document.addEventListener('pointerdown', close)
    document.addEventListener('keydown', close)
    return () => {
      document.removeEventListener('pointerdown', close)
      document.removeEventListener('keydown', close)
    }
  }, [open])

  return (
    <div className={styles.account} ref={ref}>
      <button
        type="button"
        className={styles.avatar}
        aria-haspopup="true"
        aria-expanded={open}
        onClick={() => setOpen((value) => !value)}
      >
        <span aria-hidden="true">{initials}</span>
        <span className={styles.srOnly}>Профил: {name}</span>
      </button>
      {open && (
        <div className={styles.menu}>
          <p className={styles.menuName}>{name}</p>
          <Link href={accountUrl} className={styles.menuItem} onClick={() => setOpen(false)}>
            Профил
          </Link>
          <Link href={logoutUrl} className={styles.menuItem}>
            Изход
          </Link>
        </div>
      )}
    </div>
  )
}
