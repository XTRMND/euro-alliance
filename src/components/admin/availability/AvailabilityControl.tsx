'use client'

import { useEffect, useRef, useState } from 'react'
import {
  type Availability,
  availabilityLabels,
  availabilityOf,
  switchOffOptions,
} from '@/lib/availability'
import styles from './availability.module.css'

// «Провежда се» (Trello #28): the record's state as a pill, and «Скрий…», which opens a dialog
// with the two ways of switching off (the user, 04.12.2026: «give them both options … as a wizard
// pop up upon clicking hide»). «Покажи отново» turns it back on in one click. Either applies at
// once (`/api/<collection>/<id>/availability`), keeping a draft in progress (src/lib/set-availability.ts).

type Props = {
  collection: 'courses' | 'professions'
  id: number | string
  value: string | null | undefined
  /** The record's name, for the dialog's title and the buttons' accessible names. */
  title: string
  onChange: (value: Availability) => void
  /** In a list row: the pill only when switched off. */
  compact?: boolean
}

async function save(collection: Props['collection'], id: Props['id'], availability: Availability) {
  const response = await fetch(`/api/${collection}/${id}/availability`, {
    method: 'POST',
    credentials: 'include',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ availability }),
  })
  if (!response.ok) throw new Error(String(response.status))
}

export function AvailabilityControl({ collection, id, value, title, onChange, compact }: Props) {
  const current = availabilityOf({ availability: value })
  const dialog = useRef<HTMLDialogElement>(null)
  const [choice, setChoice] = useState<Exclude<Availability, 'running'>>('paused')
  const [busy, setBusy] = useState(false)
  /** Which action failed: «Скрий» shows it in the dialog, «Покажи отново» beside the button. */
  const [failed, setFailed] = useState<'hide' | 'show' | null>(null)
  const noun = collection === 'courses' ? 'курса' : 'професията'
  // A profession is on the site through its courses (the «Професии» listing lists courses): one
  // that is «running» but has no published course shows nowhere, and the pill says so (the user,
  // 07.12.2026) instead of «Провежда се».
  const [courses, setCourses] = useState<number | null>(null)
  useEffect(() => {
    if (collection !== 'professions' || compact) return
    let cancelled = false
    const query = new URLSearchParams({
      'where[profession][equals]': String(id),
      'where[_status][equals]': 'published',
      'where[availability][equals]': 'running',
      limit: '1',
      depth: '0',
    })
    fetch(`/api/courses?${query}`, { credentials: 'same-origin' })
      .then((response) => (response.ok ? response.json() : null))
      .then((result: { totalDocs?: number } | null) => {
        if (!cancelled && result) setCourses(result.totalDocs ?? 0)
      })
      .catch(() => undefined)
    return () => {
      cancelled = true
    }
  }, [collection, compact, id])
  const empty = current === 'running' && courses === 0

  const apply = async (next: Availability) => {
    setBusy(true)
    setFailed(null)
    try {
      await save(collection, id, next)
      dialog.current?.close()
      onChange(next)
    } catch {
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
          onClick={() => {
            setChoice('paused')
            setFailed(null)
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

      <dialog ref={dialog} className={styles.dialog} aria-labelledby={`availability-${id}`}>
        <form
          method="dialog"
          onSubmit={(event) => {
            event.preventDefault()
            void apply(choice)
          }}
        >
          <h2 id={`availability-${id}`} className={styles.dialogTitle}>
            Скриване на {noun}
          </h2>
          <p className={styles.dialogLead}>
            «{title}» остава в админа и се връща с «Покажи отново». Промяната важи веднага.
          </p>
          <fieldset className={styles.options}>
            <legend className={styles.srOnly}>Как да се скрие</legend>
            {switchOffOptions.map((option) => (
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
              Не се запази. Опитайте отново.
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
            <button type="submit" className={styles.primary} disabled={busy}>
              Скрий
            </button>
          </div>
        </form>
      </dialog>
    </div>
  )
}
