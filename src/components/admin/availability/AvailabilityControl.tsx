'use client'

import { useEffect, useRef, useState } from 'react'
import {
  type Availability,
  availabilityLabels,
  availabilityOf,
  type Switchable,
  switchOffOptionsFor,
} from '@/lib/availability'
import styles from './availability.module.css'

// «Провежда се» (Trello #28): the record's state as a pill, and «Скрий…», which opens a dialog
// with the two ways of switching off (the user, 04.12.2026: «give them both options … as a wizard
// pop up upon clicking hide»). «Покажи отново» turns it back on in one click. Either applies at
// once (`/api/<collection>/<id>/availability`), keeping a draft in progress (src/lib/set-availability.ts).
//
// A profession and a programme's page (Trello #61) can be switched off only once nothing under
// them is on the site: until then «Скрий…» is disabled and says how many courses (and, for the
// teachers' page, programmes) are still shown. The server refuses it too. Switching back on is
// one click, and it doesn't switch on what is under it. A programme's page and a programme for
// teachers have only «Скрий напълно»: there is no page to leave with a notice.

type Props = {
  collection: Switchable
  id: number | string
  value: string | null | undefined
  /** The record's name, for the dialog's title and the buttons' accessible names. */
  title: string
  onChange: (value: Availability) => void
  /** In a list row: the pill only when switched off. */
  compact?: boolean
}

type Under = { hideable: boolean; courses: number; programmes: number }

/** Thrown when the server refuses to switch off: something under the record is still shown. */
class StillVisible extends Error {
  constructor(readonly under: Under) {
    super('visible')
  }
}

async function save(collection: Props['collection'], id: Props['id'], availability: Availability) {
  const response = await fetch(`/api/${collection}/${id}/availability`, {
    method: 'POST',
    credentials: 'include',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ availability }),
  })
  if (response.status === 409) throw new StillVisible((await response.json()) as Under)
  if (!response.ok) throw new Error(String(response.status))
}

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`

/** «2 курса и 29 програми»: what is still on the site under the record. */
export function stillShown(under: Pick<Under, 'courses' | 'programmes'>): string {
  return [
    under.courses ? plural(under.courses, 'курс', 'курса') : null,
    under.programmes ? plural(under.programmes, 'програма', 'програми') : null,
  ]
    .filter(Boolean)
    .join(' и ')
}

const nouns: Record<Switchable, string> = {
  courses: 'курса',
  professions: 'професията',
  programs: 'страницата',
  'teacher-programmes': 'програмата',
}

export function AvailabilityControl({ collection, id, value, title, onChange, compact }: Props) {
  const current = availabilityOf({ availability: value })
  const dialog = useRef<HTMLDialogElement>(null)
  const options = switchOffOptionsFor(collection)
  const [choice, setChoice] = useState<Exclude<Availability, 'running'>>(options[0].value)
  const [busy, setBusy] = useState(false)
  /** Which action failed: «Скрий» shows it in the dialog, «Покажи отново» beside the button. */
  const [failed, setFailed] = useState<'hide' | 'show' | null>(null)
  const noun = nouns[collection]
  const parent = collection === 'professions' || collection === 'programs'
  // A profession is on the site through its courses (the «Професии» listing lists courses): one
  // that is «running» but has no published course shows nowhere, and the pill says so (the user,
  // 07.12.2026) instead of «Провежда се».
  const [under, setUnder] = useState<Under | null>(null)
  useEffect(() => {
    if (!parent || compact) return
    let cancelled = false
    fetch(`/api/${collection}/${id}/availability`, { credentials: 'same-origin' })
      .then((response) => (response.ok ? response.json() : null))
      .then((result: Under | null) => {
        if (!cancelled && result) setUnder(result)
      })
      .catch(() => undefined)
    return () => {
      cancelled = true
    }
  }, [collection, compact, id, parent, value])
  const courses = collection === 'professions' && under ? under.courses : null
  /** Something under it is still on the site: it can't be switched off yet. */
  const blocked = under && under.courses + under.programmes > 0 ? stillShown(under) : null
  const [refused, setRefused] = useState<string | null>(null)
  const empty = current === 'running' && courses === 0

  const apply = async (next: Availability) => {
    setBusy(true)
    setFailed(null)
    setRefused(null)
    try {
      await save(collection, id, next)
      dialog.current?.close()
      onChange(next)
    } catch (error) {
      if (error instanceof StillVisible) setRefused(stillShown(error.under))
      setFailed(next === 'running' ? 'show' : 'hide')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className={styles.control} data-size={compact ? 'row' : 'form'}>
      {(!compact || current !== 'running') && (
        <span className={styles.pill} data-state={empty ? 'empty' : current}>
          {empty
            ? 'Няма курсове на сайта'
            : courses && current === 'running'
              ? `${availabilityLabels[current]} · ${courses} ${courses === 1 ? 'курс' : 'курса'}`
              : availabilityLabels[current]}
        </span>
      )}
      {empty && (
        <p className={styles.hint}>
          Професията се вижда на сайта чрез курсовете си. Добавете публикуван курс към нея, за да се
          появи в «Професии».
        </p>
      )}
      {current === 'running' ? (
        <button
          type="button"
          className={styles.button}
          aria-haspopup="dialog"
          aria-label={compact ? `Скрий: ${title}` : undefined}
          disabled={Boolean(blocked)}
          aria-describedby={blocked ? `availability-why-${id}` : undefined}
          onClick={() => {
            setChoice(options[0].value)
            setFailed(null)
            setRefused(null)
            dialog.current?.showModal()
          }}
        >
          Скрий…
        </button>
      ) : (
        <button
          type="button"
          className={styles.button}
          disabled={busy}
          aria-label={compact ? `Покажи отново: ${title}` : undefined}
          onClick={() => apply('running')}
        >
          Покажи отново
        </button>
      )}
      {failed === 'show' && (
        <p className={styles.error} role="alert">
          Не се запази. Опитайте отново.
        </p>
      )}
      {parent && !compact && current === 'running' && blocked && (
        <p id={`availability-why-${id}`} className={styles.hint}>
          Не може да се скрие, докато на сайта се{' '}
          {under!.courses + under!.programmes === 1 ? 'показва' : 'показват'} {blocked}. Скрийте{' '}
          {under!.courses + under!.programmes === 1 ? 'го' : 'ги'} първо.
        </p>
      )}
      {parent && !compact && current !== 'running' && (
        <p className={styles.hint}>
          «Покажи отново» връща само {noun}. Курсовете под нея се показват отделно, а показването на
          курс не я връща.
        </p>
      )}

      <dialog ref={dialog} className={styles.dialog} aria-labelledby={`availability-${id}`}>
        {/* Not a <form>: in a record's edit screen this sits inside Payload's own form, and a
            nested form's submit button saved the whole record instead of hiding it (found by
            Trello #61's test; the list row was never affected). */}
        <div>
          <h2 id={`availability-${id}`} className={styles.dialogTitle}>
            Скриване на {noun}
          </h2>
          <p className={styles.dialogLead}>
            «{title}» остава в админа и се връща с «Покажи отново». Промяната важи веднага.
          </p>
          <fieldset className={styles.options}>
            <legend className={styles.srOnly}>Как да се скрие</legend>
            {options.map((option) => (
              <label key={option.value} className={styles.option}>
                <input
                  type="radio"
                  name={`availability-${id}`}
                  value={option.value}
                  checked={choice === option.value}
                  onChange={() => setChoice(option.value)}
                />
                <span className={styles.optionLabel}>{option.label}</span>
                <span className={styles.optionHelp}>{option.help}</span>
              </label>
            ))}
          </fieldset>
          {failed === 'hide' && (
            <p className={styles.error} role="alert">
              {refused
                ? `Не може да се скрие, докато на сайта има ${refused}. Скрийте ги първо.`
                : 'Не се запази. Опитайте отново.'}
            </p>
          )}
          <div className={styles.actions}>
            <button
              type="button"
              className={styles.secondary}
              onClick={() => dialog.current?.close()}
            >
              Отказ
            </button>
            <button
              type="button"
              className={styles.primary}
              disabled={busy}
              onClick={() => void apply(choice)}
            >
              Скрий
            </button>
          </div>
        </div>
      </dialog>
    </div>
  )
}
