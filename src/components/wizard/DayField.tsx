'use client'

import { type ChangeEvent, type InputHTMLAttributes, useLayoutEffect, useRef } from 'react'
import { shownDay } from '@/lib/inquiries'

type Props = Omit<InputHTMLAttributes<HTMLInputElement>, 'value' | 'onChange' | 'type'> & {
  /** As shown: «31.12.2026», or the part typed so far. */
  value: string
  onChange: (value: string) => void
  /** The days it takes, as digits («31122026»): a digit is taken only while one can follow. */
  days: string[]
}

const digitsOf = (text: string) => text.replace(/\D/g, '')

/** Where the caret goes in `text` to stand after `count` digits. */
function caretAfter(text: string, count: number) {
  let digits = 0
  let position = 0
  while (position < text.length && digits < count) if (/\d/.test(text[position++]!)) digits++
  return position
}

/**
 * A day typed as «дд.мм.гггг» (the user, 17.12.2026, in place of the browser's date picker): the
 * number pad on a phone, the dots put in as the digits come, and a digit that no day in `days`
 * can follow is refused (no «32», no 31 April, no 13th month, no year outside the range). A date
 * pasted as «2026-12-31» is read too.
 */
export function DayField({ value, onChange, days, ...props }: Props) {
  const input = useRef<HTMLInputElement>(null)
  // Digits before the caret once the change shows: the dots move it otherwise.
  const caret = useRef<number | null>(null)

  useLayoutEffect(() => {
    const element = input.current
    if (caret.current === null || !element || document.activeElement !== element) return
    const position = caretAfter(element.value, caret.current)
    element.setSelectionRange(position, position)
    caret.current = null
  })

  const change = (event: ChangeEvent<HTMLInputElement>) => {
    const raw = event.target.value
    const old = digitsOf(value)
    let digits = digitsOf(raw)
    let before = digitsOf(raw.slice(0, event.target.selectionStart ?? raw.length)).length
    const iso = /^\s*(\d{4})-(\d{2})-(\d{2})\s*$/.exec(raw)
    if (iso) {
      digits = `${iso[3]}${iso[2]}${iso[1]}`
      before = digits.length
    } else if (digits === old && raw.length < value.length && before > 0) {
      // A dot deleted: the digit before it goes with it.
      digits = digits.slice(0, before - 1) + digits.slice(before)
      before -= 1
    }
    if (digits.length > 8 || (digits && !days.some((day) => day.startsWith(digits)))) {
      // Refused: the field keeps what it had, the caret where it was.
      const element = event.target
      const back = Math.max(0, before - (digits.length - old.length))
      requestAnimationFrame(() => {
        const position = caretAfter(element.value, back)
        element.setSelectionRange(position, position)
      })
      return
    }
    caret.current = before
    onChange(shownDay(digits))
  }

  return (
    <input
      {...props}
      ref={input}
      type="text"
      inputMode="numeric"
      autoComplete="off"
      spellCheck={false}
      value={value}
      onChange={change}
    />
  )
}
