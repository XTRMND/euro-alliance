import { getTranslations } from 'next-intl/server'
import type { ReactNode } from 'react'
import { Sticker } from '@/components/visuals/Sticker'
import { ArrowIcon } from '@/components/ui/ArrowIcon'
import { LevelTestAnchor } from './LevelTestAnchor'
import styles from './LevelTestLink.module.css'

// Level test link, Size=M (1080:348, Trello #81): the answer sheet sticker at 64px, «Не сте
// сигурни за нивото си?» and the link to the Google Form in a new tab. Under the price on the
// course page of an adults' course whose programme has a test (1081:4819).

export async function LevelTestLink({
  href,
  language,
  className,
}: {
  href: string
  language: string
  className?: string
}) {
  const t = await getTranslations()
  // The arrow stays with the last word when a narrow phone wraps the line.
  const words = t('levelTest.link').split(' ')
  const last = words.pop()
  return (
    <div className={[styles.wrap, className].filter(Boolean).join(' ')}>
      <Sticker topic="level-test" sizes="64px" className={styles.sticker} />
      <p className={styles.text}>
        <span className={styles.question}>{t('levelTest.unsure')}</span>
        <LevelTestAnchor href={href} event={{ language, source: 'course' }} className={styles.link}>
          {words.length > 0 && `${words.join(' ')} `}
          <span className={styles.last}>
            {last}
            <ArrowIcon className={styles.arrow} />
          </span>
          <span className="sr-only"> ({t('news.newWindow')})</span>
        </LevelTestAnchor>
      </p>
    </div>
  )
}

/**
 * The course's details ticket with the link under its stub (1081:4819), 28px below it; from
 * 1024px the link starts where the stub does.
 */
export function WithLevelTest({
  href,
  language,
  children,
}: {
  href: string
  language: string
  /** The details ticket. */
  children: ReactNode
}) {
  return (
    <div className={styles.withTicket}>
      {children}
      <LevelTestLink href={href} language={language} className={styles.underStub} />
    </div>
  )
}
