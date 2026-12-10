import { getTranslations } from 'next-intl/server'
import { NotifyMe } from '@/components/notify/NotifyMe'
import { Button } from '@/components/ui/Button'
import type { NotifyTarget } from '@/lib/notify'
import styles from './NoUpcomingCourses.module.css'

// Empty state / No upcoming courses (820:12373; Desktop 820:12353, Mobile 820:12363; Trello #50):
// shown in place of the course cards when a programme, or a profession, has no course with an
// upcoming or a running group, so its courses section stays on the page. A dashed card: the
// kicker, the title and a line on the left, «Уведоми ме за следващия курс» and «Запитване» on the
// right (stacked on a phone, the first button as wide as the card). The texts are UI strings.
// On a programme's page «Уведоми ме» is the form itself (Notify me 858:1281, Trello #55): the
// e-mail, the button and the consent in place of the primary button, «Запитване» under it; the
// form beside the text from 1024px. Where the page has no target to notify about (a profession's
// degree), it stays a button that opens the contact wizard on the page's topic.

type NoUpcomingCoursesProps = {
  /** «Уведоми ме за следващия курс»: the wizard, on the page's topic. */
  notifyHref: string
  /** «Запитване»: where the page's own inquiry button leads. */
  inquiryHref: string
  /** The programme to be told about: the form takes the button's place. */
  notify?: NotifyTarget
  /** The level of the card's title, under the section's heading. */
  headingLevel?: 'h3' | 'h4'
}

export async function NoUpcomingCourses({
  notifyHref,
  inquiryHref,
  notify,
  headingLevel: Heading = 'h3',
}: NoUpcomingCoursesProps) {
  const t = await getTranslations('noUpcoming')
  return (
    <div className={styles.card} data-form={notify ? '' : undefined}>
      <div className={styles.text}>
        <p className={styles.kicker}>{t('kicker')}</p>
        <Heading className={styles.title}>{t('title')}</Heading>
        <p className={styles.line}>{t('text')}</p>
      </div>
      <div className={styles.actions}>
        {notify ? (
          <NotifyMe target={notify} />
        ) : (
          <Button href={notifyHref} className={styles.notify}>
            {t('notify')}
          </Button>
        )}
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
