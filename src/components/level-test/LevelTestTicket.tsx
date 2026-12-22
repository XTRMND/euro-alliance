import { getTranslations } from 'next-intl/server'
import { CountBubble } from '@/components/patterns/CountBubble'
import { Sticker } from '@/components/visuals/Sticker'
import type { LevelTest } from '@/lib/level-test'
import { anchors } from '@/lib/routes'
import { LevelTestAnchor } from './LevelTestAnchor'
import styles from './LevelTestTicket.module.css'

// Level test ticket, Languages=One (1080:259 / 1080:303, Trello #81): a programme's free test
// under «Учебни системи и нива», in place of the section's text link. The stub with the answer
// sheet sticker, a dashed perforation with two paper notches (so on paper sections only), the
// «Безплатно» tag and kicker, the title, the language and levels, the button to the Google Form
// in a new tab and the count of questions in the corner. Side by side from 768px, the stub on top
// below. Nothing about time, results or e-mails (EA, 22.12.2026).

export async function LevelTestTicket({ test, language }: { test: LevelTest; language: string }) {
  const t = await getTranslations()
  // «Английски език · нива от A1 до B2 · онлайн»: the levels only where the record has them.
  const { levelFrom: from, levelTo: to } = test
  const levels =
    from && to && to !== from
      ? t('levelTest.levels', { from, to })
      : from
        ? t('levelTest.level', { level: from })
        : null
  const meta = [
    t('levelTest.language', { language: t(`languages.${language}` as 'languages.english') }),
    levels,
    t('levelTest.online'),
  ]
    .filter(Boolean)
    .join(' · ')
  return (
    <div id={anchors.levelTest} className={styles.ticket}>
      <div className={styles.stub}>
        <Sticker
          topic="level-test"
          sizes="(min-width: 768px) 164px, 128px"
          className={styles.sticker}
        />
      </div>
      <div className={styles.main}>
        <p className={styles.kicker}>
          <span className={styles.tag}>{t('levelTest.tag')}</span>
          <span>{t('levelTest.kicker')}</span>
        </p>
        <h3 className={styles.title}>{t('levelTest.title')}</h3>
        <p className={styles.meta}>{meta}</p>
        <div className={styles.actions}>
          <LevelTestAnchor
            href={test.formUrl}
            event={{ language, source: 'programme' }}
            button
            className={styles.button}
          >
            {t('levelTest.start')}
            <span className="sr-only"> ({t('news.newWindow')})</span>
          </LevelTestAnchor>
          <p className={styles.note}>{t('levelTest.opensIn')}</p>
        </div>
      </div>
      {test.questions && (
        <CountBubble
          number={String(test.questions)}
          label={t('levelTest.questions', { count: test.questions })}
          className={styles.bubble}
        />
      )}
    </div>
  )
}
