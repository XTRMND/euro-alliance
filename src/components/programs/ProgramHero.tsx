import type { ReactNode } from 'react'
import { Breadcrumb } from '@/components/patterns/Breadcrumb'
import { CountBubble } from '@/components/patterns/CountBubble'
import { withHighlight } from '@/components/patterns/Highlight'
import { CourseVisual } from '@/components/visuals/CourseVisual'
import { ChalkboardArt } from '@/components/visuals/ChalkboardArt'
import { WindowsArt } from '@/components/visuals/WindowsArt'
import type { Program } from '@/payload-types'
import landing from '@/styles/landing.module.css'
import styles from './ProgramHero.module.css'

// The course-page hero of every program that isn't a language (Vouchers 236:3407, Professions
// 236:3683 …): breadcrumb, the H1 with its highlight, the lead and the buttons; beside it the
// Course visual with the program's sticker and the count bubble («6 КУРСА»). The highlighted
// phrase takes a line of its own unless the program says otherwise (Translations keeps one
// line, 171:2527). On mobile the visual
// follows the buttons. It lands once like the course page: the copy rises, the sticker settles
// from Pose=Intro, the bubble turns in. The H1 rises without fading (it's the LCP candidate).
// «Компютърно обучение» has art of its own in the same box: two windows with the sticker on the
// front one's screen (895:1338, Trello #56); «Педагогически специалисти» a chalkboard with the
// sticker on its slate, and a white edge on its bubble (911:1533, Trello #57).

type ProgramHeroProps = {
  program: Program
  breadcrumb: { label: string; href?: string }[]
  actions: ReactNode
}

export function ProgramHero({ program, breadcrumb, actions }: ProgramHeroProps) {
  const { hero } = program
  const bubble = hero.countBubble?.value ? hero.countBubble : null
  return (
    <div className={styles.hero}>
      <div className={styles.inner}>
        <div className={styles.copy}>
          <div className={landing.copy}>
            <Breadcrumb items={breadcrumb} />
          </div>
          {hero.kicker && <p className={[styles.kicker, landing.copy].join(' ')}>{hero.kicker}</p>}
          <h1
            className={[styles.title, hero.highlightBreak !== false && styles.break, landing.rise]
              .filter(Boolean)
              .join(' ')}
          >
            {withHighlight(hero.heading, hero.highlight)}
          </h1>
          {hero.lead && <p className={[styles.lead, landing.copy].join(' ')}>{hero.lead}</p>}
          <div className={[styles.actions, landing.copy].join(' ')}>{actions}</div>
        </div>
        {hero.sticker && (
          <div
            className={[
              styles.art,
              (program.type === 'computer' || program.type === 'teachers') && styles.scaled,
            ]
              .filter(Boolean)
              .join(' ')}
          >
            {program.type === 'computer' ? (
              <WindowsArt topic={hero.sticker} className={styles.windows} />
            ) : program.type === 'teachers' ? (
              <ChalkboardArt topic={hero.sticker} className={styles.windows} />
            ) : (
              <CourseVisual
                topic={hero.sticker}
                landing
                eager
                sizes="(min-width: 1024px) 362px, 72vw"
                className={styles.visual}
              />
            )}
            {bubble && (
              <CountBubble
                number={bubble.value!}
                label={bubble.label ?? ''}
                className={[
                  styles.bubble,
                  program.type === 'computer' && styles.windowsBubble,
                  program.type === 'teachers' && styles.boardBubble,
                  landing.badge,
                ]
                  .filter(Boolean)
                  .join(' ')}
              />
            )}
          </div>
        )}
      </div>
    </div>
  )
}
