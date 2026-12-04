import { useEffect, type RefObject } from 'react'

/**
 * Keeps a modal <dialog> from staying open where it can't be seen. An open modal makes the rest
 * of the page inert, and `globals.css` stops the page scrolling behind it; if its container is
 * then hidden (the mobile menu from the header's breakpoint, the filters sheet from 1024px)
 * because the window was widened, zoomed or turned, the page looked frozen: the header didn't
 * answer and nothing scrolled (Trello #25). The dialog closes as soon as it loses its box.
 * A page coming back from the back/forward cache shows without its dialogs too.
 */
export function useModalGuard(ref: RefObject<HTMLDialogElement | null>) {
  useEffect(() => {
    const dialog = ref.current
    if (!dialog) return
    // A hidden ancestor (or a hidden dialog) leaves it with no box, even in the top layer. Not a
    // ResizeObserver: it reports changes between frames, and a dialog opened and hidden before
    // the next frame never reports one.
    const closeIfHidden = () => {
      if (dialog.open && dialog.getClientRects().length === 0) dialog.close()
    }
    const onPageShow = (event: PageTransitionEvent) => {
      if (event.persisted && dialog.open) dialog.close()
    }
    window.addEventListener('resize', closeIfHidden)
    window.addEventListener('pageshow', onPageShow)
    return () => {
      window.removeEventListener('resize', closeIfHidden)
      window.removeEventListener('pageshow', onPageShow)
    }
  }, [ref])
}
