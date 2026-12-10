import { getTranslations } from 'next-intl/server'
import { Button } from '@/components/ui/Button'
import styles from './NoUpcomingCourses.module.css'

// Empty state / No upcoming courses (820:12373; Desktop 820:12353, Mobile 820:12363; Trello #50):
// shown in place of the course cards when a programme, or a profession, has no course with an
// upcoming or a running group, so its courses section stays on the page. A dashed card: the
// kicker, the title and a line on the left, «Уведоми ме за следващия курс» and «Запитване» on the
// right (stacked on a phone, the first button as wide as the card). The texts are UI strings.
// There's no «leave your e-mail» flow of its own: «Уведоми ме» opens the contact wizard on the
// page's topic, as the notify button of a course without seats opens its enrol wizard (Trello #28).

type NoUpcomingCoursesProps = {
  /** «Уведоми ме за следващия курс»: the wizard, on the page's topic. */
  notifyHref: string
  /** «Запитване»: where the page's own inquiry button leads. */
  inquiryHref: string
  /** The level of the card's title, under the section's heading. */
  headingLevel?: 'h3' | 'h4'
}

export async function NoUpcomingCourses({
  notifyHref,
  inquiryHref,
  headingLevel: Heading = 'h3',
}: NoUpcomingCoursesProps) {
  const t = await getTranslations('noUpcoming')
  return (
    <div className={styles.card}>
      <div className={styles.text}>
        <p className={styles.kicker}>{t('kicker')}</p>
        <Heading className={styles.title}>{t('title')}</Heading>
        <p className={styles.line}>{t('text')}</p>
      </div>
      <div className={styles.actions}>
        <Button href={notifyHref} className={styles.notify}>
          {t('notify')}
        </Button>
        <Button href={inquiryHref} variant="link">
          {t('inquiry')}
        </Button>
      </div>
    </div>
  )
}

/**
 * «Не намирате подходящ курс?» with «Запитване»: the dashed card that completes the last row of
 * the course cards, so no part of it stays empty (Trello #50). Centred, with the primary button,
 * as the frame of «Компютърно обучение» has it (906:8087, Trello #56).
 */
export async function MissingCourseNote({ inquiryHref }: { inquiryHref: string }) {
  const t = await getTranslations('noUpcoming.missing')
  return (
    <div className={styles.missing}>
      <h3 className={styles.missingTitle}>{t('title')}</h3>
      <Button href={inquiryHref}>{t('cta')}</Button>
    </div>
  )
}
