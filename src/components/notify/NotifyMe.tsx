import { getTranslations } from 'next-intl/server'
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
  // The form's strings, resolved here: the browser gets a dozen plain strings, no library. The
  // two sentences with something inside them are split at their tags.
  const t = await getTranslations('notify')
  const [consent, consentLink = ''] = t.raw('consent').split(/<link>|<\/link>/)
  const [sentBefore, sentAfter = ''] = t.raw('sentText').split('<b>{email}</b>')
  return (
    <NotifyForm
      labels={{
        label: t('label'),
        placeholder: t('placeholder'),
        submit: t('submit'),
        sending: t('sending'),
        consent: consent.trim(),
        consentLink,
        invalidEmail: t('invalidEmail'),
        consentRequired: t('consentRequired'),
        error: t('error'),
        sentTitle: t('sentTitle'),
        sentBefore,
        sentAfter,
      }}
      target={targetValue(target)}
      layout={layout}
      privacyHref={routes.privacy()}
      // eslint-disable-next-line react-hooks/purity -- the request's own time, once per render
      startedAt={Date.now()}
      id={id}
      className={className}
    />
  )
}

/** Where a «Уведоми ме» button on the same page scrolls to. */
export const notifyAnchor = 'uvedomi-me'
