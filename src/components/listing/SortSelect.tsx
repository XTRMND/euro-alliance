'use client'

import { useRouter } from 'next/navigation'
import { useTransition } from 'react'
import styles from './Listing.module.css'

// The listing's sort (80:995): a select that goes to the same view in the other order. It's a
// form with the view's other parameters, so without scripts «Подреди» submits it.

type SortSelectProps = {
  label: string
  submit: string
  /** The address parameter's name and each order's value ('' for the default). */
  name: string
  value: string
  options: { value: string; label: string }[]
  /** The view's other parameters, kept as they are. */
  params: [string, string][]
  /** The listing's path. */
  action: string
}

export function SortSelect({
  label,
  submit,
  name,
  value,
  options,
  params,
  action,
}: SortSelectProps) {
  const router = useRouter()
  const [pending, startTransition] = useTransition()

  const go = (next: string) => {
    const query = new URLSearchParams(params)
    if (next) query.set(name, next)
    const text = query.toString()
    startTransition(() => router.push(text ? `${action}?${text}` : action, { scroll: false }))
  }

  return (
    <form action={action} method="get" className={styles.sort} aria-busy={pending}>
      {params.map(([key, param]) => (
        <input key={`${key}=${param}`} type="hidden" name={key} value={param} />
      ))}
      <label className={styles.sortBox}>
        <span className={styles.sortLabel}>{label}</span>
        <span className={styles.selectBox}>
          <select
            name={name}
            className={styles.select}
            defaultValue={value}
            onChange={(event) => go(event.target.value)}
          >
            {options.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
        </span>
      </label>
      <button type="submit" className={styles.sortSubmit}>
        {submit}
      </button>
    </form>
  )
}
