import type { CSSProperties } from 'react'
import styles from './SubjectsTable.module.css'

// «Учебна програма» on a profession's course (577:6280 / 579:5853): the course's subjects as a
// real table (№, Предмет, Часове), then the total and a bar split in theory and practice, both from
// the course's hours (a line under the table, so the phone's two columns don't have to hold it). A subject without hours shows «—»; on a phone the head row is for screen readers
// only, and the hours column goes when no subject has hours (as in the mobile frame). Numbers are
// navy, not Figma's sand: sand text only on navy (docs/decisions.md).

type Subject = { name: string; hours?: number | null; id?: string | null }

type SubjectsTableProps = {
  id: string
  title: string
  /** «Предметите са общи за двата курса по професията.», when they are. */
  lead?: string | null
  subjects: Subject[]
  /** «150 учебни часа». */
  total?: string | null
  /** «Теория 76 ч.» and «Практика 74 ч.», with their hours for the bar's shares. */
  split?: {
    theory: { hours: number; label: string }
    practice: { hours: number; label: string }
  } | null
  labels: { number: string; subject: string; hours: string; total: string; none: string }
}

export function SubjectsTable({
  id,
  title,
  lead,
  subjects,
  total,
  split,
  labels,
}: SubjectsTableProps) {
  const withHours = subjects.some((subject) => typeof subject.hours === 'number')
  return (
    <section className={styles.section} aria-labelledby={id}>
      <h2 id={id} className={styles.title}>
        {title}
      </h2>
      {lead && <p className={styles.lead}>{lead}</p>}
      <div className={styles.card}>
        <table className={styles.table} data-hours={withHours || undefined}>
          <thead>
            <tr>
              <th scope="col">{labels.number}</th>
              <th scope="col">{labels.subject}</th>
              <th scope="col">{labels.hours}</th>
            </tr>
          </thead>
          <tbody>
            {subjects.map((subject, index) => (
              <tr key={subject.id ?? index}>
                <td className={styles.number}>{String(index + 1).padStart(2, '0')}</td>
                <td className={styles.name}>{subject.name}</td>
                <td className={styles.hours}>
                  {typeof subject.hours === 'number' ? (
                    subject.hours
                  ) : (
                    <>
                      <span aria-hidden="true">—</span>
                      <span className="sr-only">{labels.none}</span>
                    </>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {total && (
          <p className={styles.total}>
            <span>{labels.total}</span>
            <span>{total}</span>
          </p>
        )}
        {split && (
          <p className={styles.split}>
            <span
              className={styles.theory}
              style={{ '--share': split.theory.hours } as CSSProperties}
            >
              {split.theory.label}
            </span>
            <span
              className={styles.practice}
              style={{ '--share': split.practice.hours } as CSSProperties}
            >
              {split.practice.label}
            </span>
          </p>
        )}
      </div>
    </section>
  )
}
