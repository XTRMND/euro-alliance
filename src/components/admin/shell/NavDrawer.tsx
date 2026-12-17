'use client'

import {
  type ReactNode,
  type RefObject,
  createContext,
  useContext,
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
} from 'react'
import styles from './shell.module.css'

// Below 1024px the sidebar is a drawer behind the top bar's «Меню» button (v0.85.0). The admin at
// phone width isn't designed (docs/admin-redesign.md, «Not in scope»; the frames are Trello
// #71–#74): this keeps every screen usable until they are. While the drawer is open the rest of
// the admin is inert, and Escape, the close button or a tap beside it closes it.

/** Where the drawer takes over from the sidebar (the layout is in src/app/(payload)/custom.css). */
const narrow = '(max-width: 1023px)'

type Drawer = {
  open: boolean
  setOpen: (open: boolean, returnFocus?: boolean) => void
  button: RefObject<HTMLButtonElement | null>
}

const DrawerContext = createContext<Drawer | null>(null)

export function useNavDrawer() {
  const drawer = useContext(DrawerContext)
  if (!drawer) throw new Error('useNavDrawer outside NavDrawerProvider')
  return drawer
}

const subscribe = (onChange: () => void) => {
  const query = window.matchMedia(narrow)
  query.addEventListener('change', onChange)
  return () => query.removeEventListener('change', onChange)
}

/** The drawer's state, shared by the sidebar and the top bar's button. Renders no element. */
export function NavDrawerProvider({ children }: { children: ReactNode }) {
  const [wanted, setWanted] = useState(false)
  const isNarrow = useSyncExternalStore(
    subscribe,
    () => window.matchMedia(narrow).matches,
    () => false,
  )
  // Wider than the drawer's breakpoint the sidebar is always there: nothing is open.
  const open = wanted && isNarrow
  const button = useRef<HTMLButtonElement>(null)
  // Closed by the button, Escape or a tap beside it, focus goes back to «Меню» once the top bar
  // is no longer inert; closed by a link, it goes with the next screen.
  const focusBack = useRef(false)

  const setOpen = (next: boolean, returnFocus = true) => {
    focusBack.current = !next && returnFocus
    setWanted(next)
  }

  useEffect(() => {
    if (!open) return
    const menuButton = button.current
    // The screen and the top bar are out of reach while the drawer is open.
    const rest = document.querySelectorAll<HTMLElement>(
      '.template-default__wrap, [data-admin="top"]',
    )
    rest.forEach((element) => element.setAttribute('inert', ''))
    const root = document.documentElement
    const overflow = root.style.overflow
    root.style.overflow = 'hidden'
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return
      focusBack.current = true
      setWanted(false)
    }
    document.addEventListener('keydown', onKey)
    return () => {
      rest.forEach((element) => element.removeAttribute('inert'))
      root.style.overflow = overflow
      document.removeEventListener('keydown', onKey)
      if (focusBack.current) menuButton?.focus()
      focusBack.current = false
    }
  }, [open])

  return <DrawerContext value={{ open, setOpen, button }}>{children}</DrawerContext>
}

/** The sidebar: a column beside the screen, or the drawer. */
export function NavPanel({ children }: { children: ReactNode }) {
  const { open, setOpen } = useNavDrawer()
  const close = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    if (open) close.current?.focus()
  }, [open])

  return (
    <>
      <aside
        id="admin-nav"
        className={`nav ${styles.nav}`}
        aria-label="Меню"
        data-open={open || undefined}
        // A link closes it: the next screen is on its way. (Focus goes with the page.)
        onClick={(event) => {
          if (open && (event.target as Element).closest('a')) setOpen(false, false)
        }}
      >
        <button
          ref={close}
          type="button"
          className={styles.close}
          aria-label="Затвори менюто"
          onClick={() => setOpen(false)}
        >
          <svg width="20" height="20" viewBox="0 0 20 20" aria-hidden="true">
            <path
              d="M5 5l10 10M15 5 5 15"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.75"
              strokeLinecap="round"
            />
          </svg>
        </button>
        {children}
      </aside>
      {open && <div className={styles.scrim} aria-hidden="true" onClick={() => setOpen(false)} />}
    </>
  )
}
