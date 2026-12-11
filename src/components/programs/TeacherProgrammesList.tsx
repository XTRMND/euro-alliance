import { getTranslations } from 'next-intl/server'
import { ProfessionRow } from '@/components/professions/ProfessionRow'
import { Tape } from '@/components/visuals/Tape'
import { routes, topicValues } from '@/lib/routes'
import type { TeacherProgramme } from '@/payload-types'
import styles from './TeacherProgrammesList.module.css'

// The programmes for pedagogical specialists (237:3686 / 249:3908, Trello #68): one taped white
// sheet with every programme as a Profession row without a sticker (972:4266): its code, its full
// title and «Запитване →», which opens the wizard with the programme named. In the admin's order,
// the official one; one list, two columns from 1024px, the first with the larger half (01–15 |
// 16–29), one column below, where the code goes under the title.
export async function TeacherProgrammesList({
  programmes,
  labelledBy,
}: {
  programmes: Pick<TeacherProgramme, 'id' | 'code' | 'title'>[]
  labelledBy?: string
}) {
  const t = await getTranslations('listing.professions')
  const secondColumnAt = Math.ceil(programmes.length / 2)
  return (
    <div className={styles.sheet}>
      <Tape className={styles.tape} />
      <ol
        className={[styles.list, programmes.length > 1 && styles.columns].filter(Boolean).join(' ')}
        aria-labelledby={labelledBy}
      >
        {programmes.map((programme, index) => (
          <ProfessionRow
            key={programme.id}
            code={programme.code}
            name={programme.title}
            href={
              programme.code
                ? routes.inquireProgramme(programme.code)
                : routes.contact(topicValues.other)
            }
            labels={{
              code: t('code'),
              inquire: t('inquire'),
              inquireAbout: t('inquireAbout', { name: programme.title }),
            }}
            variant="programme"
            className={index === secondColumnAt ? styles.columnStart : undefined}
          />
        ))}
      </ol>
    </div>
  )
}
