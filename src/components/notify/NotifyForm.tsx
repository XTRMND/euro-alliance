'use client'

import { useActionState, useEffect, useId, useRef } from 'react'
import { type NotifyState, requestNotify } from '@/app/(frontend)/notify-actions'
import { Button } from '@/components/ui/Button'
import { Checkbox } from '@/components/ui/Checkbox'
import styles from './NotifyForm.module.css'

// Notify me (858:1281; Trello #53, #55): «Уведоми ме за следващия курс» as a form in its host,
// always visible: the e-mail, the button and the consent tick. A real form on a Server Action,
// so it works without JavaScript (the page comes back with the state); with it, it submits in
// place. Row in a wide host from 1024px, Stack in a narrow one and below that. States: default,
// invalid (the messages at their fields, focus on the first), sending, error (a generic line
// over the form) and sent, which replaces the form and takes the focus; an address already on the
// list gets the same sent state. The course or programme is the page's, in a hidden field, never
// typed. The typed address is only ever shown as text. Its strings come as props from the server
// (NotifyMe): the form is on many pages, and a translation library in the browser for a dozen
// strings cost the farmers' page its Lighthouse score (v0.66.0's first CI runs).

export type NotifyLabels = {
  label: string
  placeholder: string
  submit: string
  sending: string
  /** The consent's sentence, and the words that link to the privacy page. */
  consent: string
  consentLink: string
  invalidEmail: string
  consentRequired: string
  error: string
  sentTitle: string
  /** «Ще ви пишем на » and «, когато обявим нова група.»: the address goes between them. */
  sentBefore: string
  sentAfter: string
}

type NotifyFormProps = {
  labels: NotifyLabels
  /** «course:{slug}» or «program:{id}», from the page. */
  target: string
  /** `row`: Row from 1024px, Stack below. `stack`: always Stack (the ticket's stub). */
  layout?: 'row' | 'stack'
  privacyHref: string
  /** When the page was rendered (ms): the form's minimum fill time is counted from it. */
  startedAt: number
  id?: string
  className?: string
}

const idle: NotifyState = { status: 'idle' }

export function NotifyForm({
  labels: t,
  target,
  layout = 'row',
  privacyHref,
  startedAt,
  id,
  className,
}: NotifyFormProps) {
  const [state, action, pending] = useActionState(requestNotify, idle)
  const uid = useId()
  const email = useRef<HTMLInputElement>(null)
  const consent = useRef<HTMLInputElement>(null)
  const sent = useRef<HTMLDivElement>(null)

  const errors = state.status === 'invalid' ? state.errors : {}
  useEffect(() => {
    if (state.status === 'sent') sent.current?.focus()
    else if (state.status === 'invalid') (state.errors.email ? email : consent).current?.focus()
  }, [state])

  const classes = [styles.notify, layout === 'row' && styles.row, className]
    .filter(Boolean)
    .join(' ')

  if (state.status === 'sent') {
    return (
      <div
        id={id}
        ref={sent}
        tabIndex={-1}
        role="status"
        className={[classes, styles.sent].join(' ')}
      >
        <svg className={styles.check} viewBox="0 0 36 36" aria-hidden="true">
          <circle cx="18" cy="18" r="18" />
          <path d="M10.5 18.5 16 24 26 13" />
        </svg>
        <div className={styles.sentText}>
          <p className={styles.sentTitle}>{t.sentTitle}</p>
          <p className={styles.sentLine}>
            {t.sentBefore}
            {/* The address is a text node in a span: never markup. */}
            <span className={styles.address}>{state.email}</span>
            {t.sentAfter}
          </p>
        </div>
      </div>
    )
  }

  // What was typed comes back after a refusal; the tick stays unless it was the thing missing.
  const typed = state.status === 'idle' ? '' : state.email
  const ticked = state.status !== 'idle' && !errors.consent
  return (
    <form id={id} action={action} noValidate className={classes} aria-busy={pending}>
      {state.status === 'error' && (
        <p className={styles.alert} role="alert">
          {t.error}
        </p>
      )}
      <div className={styles.field} data-pending={pending || undefined}>
        <label htmlFor={`${uid}-email`} className={styles.label}>
          {t.label}
        </label>
        <div className={styles.controls}>
          <div className={styles.inputWrap}>
            <input
              key={`${state.status}:${typed}`}
              ref={email}
              id={`${uid}-email`}
              name="email"
              type="email"
              inputMode="email"
              autoComplete="email"
              autoCapitalize="none"
              spellCheck={false}
              maxLength={254}
              required
              placeholder={t.placeholder}
              defaultValue={typed}
              readOnly={pending}
              aria-invalid={errors.email ? true : undefined}
              aria-describedby={errors.email ? `${uid}-email-error` : undefined}
              className={styles.input}
            />
            {errors.email && (
              <p id={`${uid}-email-error`} className={styles.error} role="alert">
                {t.invalidEmail}
              </p>
            )}
          </div>
          <Button type="submit" disabled={pending} aria-busy={pending} className={styles.submit}>
            {pending ? t.sending : t.submit}
          </Button>
        </div>
      </div>
      <div className={styles.consent} data-pending={pending || undefined}>
        <Checkbox
          key={`${state.status}:${ticked}`}
          ref={consent}
          name="consent"
          required
          defaultChecked={ticked}
          aria-invalid={errors.consent ? true : undefined}
          aria-describedby={errors.consent ? `${uid}-consent-error` : undefined}
          className={styles.tick}
          label={
            <>
              {t.consent}{' '}
              <a href={privacyHref} className={styles.link}>
                {t.consentLink}
              </a>
            </>
          }
        />
        {errors.consent && (
          <p id={`${uid}-consent-error`} className={styles.error} role="alert">
            {t.consentRequired}
          </p>
        )}
      </div>
      <input type="hidden" name="target" value={target} />
      <input type="hidden" name="startedAt" value={startedAt} />
      {/* The hidden field people leave empty. */}
      <div className={styles.trap} aria-hidden="true">
        <label>
          Website
          <input name="website" tabIndex={-1} autoComplete="off" defaultValue="" />
        </label>
      </div>
    </form>
  )
}
