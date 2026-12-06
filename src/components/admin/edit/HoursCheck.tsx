'use client'

import { useFormFields } from '@payloadcms/ui'
import { degreeRow, subjectsTotal } from '@/lib/professions'
import { useProfessionDegrees } from './use-profession-degrees'
import styles from './profession.module.css'

// Under «Хорариум» of a profession's course (Trello #27): the whole profession's hours in the
// chosen degree, and a warning when the subjects or theory and practice don't add up to the
// total. A warning only: the form still saves.

const number = (value: unknown) => (typeof value === 'number' ? value : null)

export function HoursCheck() {
  const values = useFormFields(([fields]) => ({
    profession: fields.profession?.value,
    degree: fields.degree?.value as string | undefined,
    scope: fields.scope?.value as string | undefined,
    total: number(fields['hours.total']?.value),
    theory: number(fields['hours.theory']?.value),
    practice: number(fields['hours.practice']?.value),
    subjectRows: number(fields.subjects?.rows?.length ?? fields.subjects?.value) ?? 0,
    subjectHours: Object.entries(fields)
      .filter(([key]) => /^subjects\.\d+\.hours$/.test(key))
      .map(([, field]) => ({ hours: number(field?.value) })),
  }))
  const rows = useProfessionDegrees(values.profession)
  const fullHours = degreeRow(rows ?? [], values.degree)?.fullHours ?? null

  const notes: { text: string; warn?: boolean }[] = []
  if (fullHours) {
    notes.push({
      text:
        values.scope === 'part' && values.total
          ? `Цялата професия в ${values.degree} степен: ${fullHours} ч. На сайта: «${values.total} от ${fullHours} ч.».`
          : `Цялата професия в ${values.degree} степен: ${fullHours} ч.`,
    })
  }
  const subjects =
    values.subjectHours.length === values.subjectRows ? subjectsTotal(values.subjectHours) : null
  if (values.total && subjects !== null && subjects !== values.total) {
    notes.push({
      text: `Предметите са общо ${subjects} ч., а курсът ${values.total} ч.`,
      warn: true,
    })
  }
  if (values.total && values.theory !== null && values.practice !== null) {
    const split = values.theory + values.practice
    if (split !== values.total)
      notes.push({
        text: `Теорията и практиката са общо ${split} ч., а курсът ${values.total} ч.`,
        warn: true,
      })
  }
  if (!notes.length) return null

  return (
    <ul className={styles.notes} aria-live="polite">
      {notes.map((note) => (
        <li key={note.text} className={note.warn ? styles.warn : undefined}>
          {note.text}
        </li>
      ))}
    </ul>
  )
}
