'use client'

import { type ReactNode, useEffect, useRef } from 'react'
import { queryParams } from '@/lib/routes'
import { useModalGuard } from '@/lib/use-modal-guard'
import styles from './ProjectDialog.module.css'

// The project's dialog (601:6238, Trello #37): the Details=Open card over a navy scrim, a white
// × beside it (inside it, full screen, on a phone). «Повече за проекта» is a link to
// ?proekt=<slug>, so it works without scripts (the server renders that dialog open) and can be
// shared; with scripts a click opens the dialog in place and adds the address to the history, and
// Esc, ×, the scrim or Back close it. Focus goes back to the link that opened it. The × is a
// `method="dialog"` form, so it closes the dialog without scripts too.

type ProjectDialogProps = {
  slug: string
  /** Rendered open by the server: the address names this project. */
  initiallyOpen: boolean
  titleId: string
  closeLabel: string
  children: ReactNode
}

const param = queryParams.project

function addressWith(slug: string | null) {
  const url = new URL(window.location.href)
  if (slug) url.searchParams.set(param, slug)
  else url.searchParams.delete(param)
  return `${url.pathname}${url.search}${url.hash}`
}

export function ProjectDialog({
  slug,
  initiallyOpen,
  titleId,
  closeLabel,
  children,
}: ProjectDialogProps) {
  const dialog = useRef<HTMLDialogElement>(null)
  useModalGuard(dialog)

  useEffect(() => {
    const element = dialog.current
    if (!element) return
    // Pushed by this dialog: closing goes back instead of adding another entry.
    let pushed = false
    let fromHistory = false

    const open = () => {
      if (element.open && element.matches(':modal')) return
      // The server's open dialog isn't modal: reopen it as one.
      if (element.open) element.close()
      element.showModal()
      element.scrollTop = 0
    }

    // Opened by the address (a shared link, or the server rendered it open).
    if (new URL(window.location.href).searchParams.get(param) === slug) open()

    const onClick = (event: MouseEvent) => {
      if (event.defaultPrevented || event.button !== 0) return
      if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
      const link = (event.target as Element | null)?.closest?.(`a[data-project]`)
      if (!(link instanceof HTMLAnchorElement) || link.dataset.project !== slug) return
      event.preventDefault()
      window.history.pushState({ project: slug }, '', addressWith(slug))
      pushed = true
      open()
    }

    const onClose = () => {
      if (fromHistory) {
        fromHistory = false
        return
      }
      if (new URL(window.location.href).searchParams.get(param) !== slug) return
      if (pushed) {
        pushed = false
        window.history.back()
      } else window.history.replaceState(window.history.state, '', addressWith(null))
    }

    const onPopState = () => {
      const wanted = new URL(window.location.href).searchParams.get(param) === slug
      if (wanted) open()
      else if (element.open) {
        pushed = false
        fromHistory = true
        element.close()
      }
    }

    document.addEventListener('click', onClick)
    element.addEventListener('close', onClose)
    window.addEventListener('popstate', onPopState)
    return () => {
      document.removeEventListener('click', onClick)
      element.removeEventListener('close', onClose)
      window.removeEventListener('popstate', onPopState)
    }
  }, [slug])

  return (
    <dialog
      ref={dialog}
      className={styles.dialog}
      aria-labelledby={titleId}
      open={initiallyOpen || undefined}
      onClick={(event) => {
        // The scrim: the dialog itself or the frame around the card.
        if (event.target === event.currentTarget || event.target === event.currentTarget.firstChild)
          dialog.current?.close()
      }}
    >
      <div className={styles.frame}>
        <div className={styles.body}>
          {/* First, so it takes the focus when the dialog opens. */}
          <form method="dialog" className={styles.closeForm}>
            <button type="submit" className={styles.close} aria-label={closeLabel}>
              <span aria-hidden="true">×</span>
            </button>
          </form>
          {children}
        </div>
      </div>
    </dialog>
  )
}
