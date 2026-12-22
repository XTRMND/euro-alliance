import { getTranslations } from 'next-intl/server'
import { CountBubble } from '@/components/patterns/CountBubble'
import { Sticker } from '@/components/visuals/Sticker'
import type { AnalyticsEvents } from '@/lib/analytics'
import type { LevelTest } from '@/lib/level-test'
import { anchors } from '@/lib/routes'
import { LevelTestAnchor } from './LevelTestAnchor'
import styles from './LevelTestTicket.module.css'

// Level test ticket (Trello #81): the free tests' Google Forms. Languages=One (1080:259 / 1080:303)
// on a programme's page, under «Учебни системи и нива» in place of the section's text link: «Започнете
// теста», Primary. Languages=Two (1080:280 / 1080:324) on «Езикови курсове»: a Secondary button per
// language, «Тест по английски», and every language's levels in the line above them. The stub with
// the answer sheet sticker, a dashed perforation with two paper notches (so on paper sections
// only), the «Безплатно» tag and kicker, the title, the note and the count of questions in the
// corner, while the tests have the same count. Side by side from 768px, the stub on top below.
// Nothing about time, results or e-mails (EA, 22.12.2026).

export type LevelTestSlot = { test: LevelTest; language: string }

type LevelTestTicketProps = {
  tests: LevelTestSlot[]
  source: AnalyticsEvents['level_test_click']['source']
  /** h3 under a section's heading; h2 where the ticket follows the page's h1. */
  headingLevel?: 'h2' | 'h3'
}

export async function LevelTestTicket({
  tests,
  source,
  headingLevel: Heading = 'h3',
}: LevelTestTicketProps) {
  const t = await getTranslations()
  if (tests.length === 0) return null
  const name = (language: string) => t(`languages.${language}` as 'languages.english')
  const levelsOf = ({ levelFrom: from, levelTo: to }: LevelTest) =>
    from && to && to !== from
      ? t('levelTest.levels', { from, to })
      : from
        ? t('levelTest.level', { level: from })
        : null
  const one = tests.length === 1
  // One: «Английски език · нива от A1 до B2 · онлайн». More: «Английски: от A1 до B2 · Немски: от
  // A1 до B1 · онлайн», a language a line on a phone. The levels only where the record has them.
  const parts = one
    ? [
        [
          t('levelTest.language', { language: name(tests[0].language) }),
          levelsOf(tests[0].test),
          t('levelTest.online'),
        ]
          .filter(Boolean)
          .join(' · '),
      ]
    : tests.map(({ test, language }, index) => {
        const { levelFrom: from, levelTo: to } = test
        const levels =
          from && to && to !== from
            ? t('levelTest.languageLevels', { language: name(language), from, to })
            : from
              ? t('levelTest.languageLevel', { language: name(language), level: from })
              : name(language)
        return index === tests.length - 1 ? `${levels} · ${t('levelTest.online')}` : levels
      })
  const questions = tests[0].test.questions
  const sameCount = tests.every(({ test }) => test.questions === questions)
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
        <Heading className={styles.title}>{t('levelTest.title')}</Heading>
        <p className={styles.meta}>
          {parts.map((part, index) => (
            <span key={index} className={styles.part}>
              {index > 0 && <span className={styles.separator}> · </span>}
              {part}
            </span>
          ))}
        </p>
        <div className={styles.actions}>
          {tests.map(({ test, language }) => (
            <LevelTestAnchor
              key={language}
              href={test.formUrl}
              event={{ language, source }}
              button={one ? 'primary' : 'secondary'}
              className={styles.button}
            >
              {one
                ? t('levelTest.start')
                : t('levelTest.startIn', { language: language as 'english' })}
              <span className="sr-only"> ({t('news.newWindow')})</span>
            </LevelTestAnchor>
          ))}
          <p className={styles.note}>{t('levelTest.opensIn')}</p>
        </div>
      </div>
      {questions && sameCount && (
        <CountBubble
          number={String(questions)}
          label={t('levelTest.questions', { count: questions })}
          className={styles.bubble}
        />
      )}
    </div>
  )
}
