import { List } from '@/components/patterns/List'
import { Tape } from '@/components/visuals/Tape'
import type { TeacherProgramme } from '@/payload-types'
import styles from './TeacherProgrammesList.module.css'

// The programmes for pedagogical specialists (836:6572 / 836:12617, Trello #52): one taped white
// sheet (the Index card's paper) with every programme as a numbered List row, in the admin's
// order, which is the official one (01–29). One list: two columns from 1024px, the first with the
// larger half (01–15 | 16–29), one column below. The numbers are the official list's.
export function TeacherProgrammesList({
  programmes,
  labelledBy,
}: {
  programmes: Pick<TeacherProgramme, 'number' | 'title'>[]
  labelledBy?: string
}) {
  return (
    <div className={styles.sheet} role="group" aria-labelledby={labelledBy}>
      <Tape className={styles.tape} />
      <List
        marker="number"
        secondColumnAt={programmes.length > 1 ? Math.ceil(programmes.length / 2) : undefined}
        items={programmes.map((programme) => ({ no: programme.number, text: programme.title }))}
      />
    </div>
  )
}
