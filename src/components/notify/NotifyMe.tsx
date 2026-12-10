import { NextIntlClientProvider } from 'next-intl'
import { getMessages } from 'next-intl/server'
import { routes } from '@/lib/routes'
import { type NotifyTarget, targetValue } from '@/lib/notify'
import { NotifyForm } from './NotifyForm'

// The «Уведоми ме» form for a host (Trello #55): the page says which course or programme, and
// when it was rendered. Pages render on request, so the time is the visitor's own page load.

export async function NotifyMe({
  target,
  layout,
  id,
  className,
}: {
  target: NotifyTarget
  layout?: 'row' | 'stack'
  id?: string
  className?: string
}) {
  // Only the form's own strings go to the browser.
  const messages = await getMessages()
  return (
    <NextIntlClientProvider messages={{ notify: messages.notify }}>
      <NotifyForm
        target={targetValue(target)}
        layout={layout}
        privacyHref={routes.privacy()}
        // eslint-disable-next-line react-hooks/purity -- the request's own time, once per render
        startedAt={Date.now()}
        id={id}
        className={className}
      />
    </NextIntlClientProvider>
  )
}

/** Where a «Уведоми ме» button on the same page scrolls to. */
export const notifyAnchor = 'uvedomi-me'
