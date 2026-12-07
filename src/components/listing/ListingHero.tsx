import type { ReactNode } from 'react'
import { Breadcrumb } from '@/components/patterns/Breadcrumb'
import { CountBubble } from '@/components/patterns/CountBubble'
import { withHighlight } from '@/components/patterns/Highlight'
import heroStyles from '@/components/programs/ProgramHero.module.css'
import { CourseVisual } from '@/components/visuals/CourseVisual'
import { Flag, type FlagLanguage } from '@/components/visuals/Flag'
import type { StickerTopic } from '@/components/visuals/Sticker'
import landing from '@/styles/landing.module.css'
import styles from './ListingHero.module.css'

// The hero of the two course listings (Trello #39; «Езици» 621:6331, «Професии» 236:3683): the
// programme pages' course-page hero (its layout and styles), with a computed count in the bubble
// («7 ЕЗИКА», «20 ПРОФЕСИИ»). «Езици» has three flag stickers on the halftone panel; «Професии»
// the «Professional» sticker. On a phone the copy and the buttons come before the art, as on the
// programme pages (the «Езици» mobile frame, 116:557, still has the old plain hero).

type ListingHeroProps = {
  breadcrumb: { label: string; href?: string }[]
  heading: string
  highlight?: string | null
  lead?: string | null
  actions: ReactNode
  /** Up to three flags, or one sticker. */
  art: { flags: FlagLanguage[] } | { sticker: StickerTopic }
  bubble?: { number: string; label: string } | null
}

export function ListingHero({
  breadcrumb,
  heading,
  highlight,
  lead,
  actions,
  art,
  bubble,
}: ListingHeroProps) {
  return (
    <div className={heroStyles.hero}>
      <div className={heroStyles.inner}>
        <div className={heroStyles.copy}>
          <div className={landing.copy}>
            <Breadcrumb items={breadcrumb} />
          </div>
          <h1 className={[heroStyles.title, heroStyles.break, landing.rise].join(' ')}>
            {withHighlight(heading, highlight)}
          </h1>
          {lead && <p className={[heroStyles.lead, landing.copy].join(' ')}>{lead}</p>}
          <div className={[heroStyles.actions, landing.copy].join(' ')}>{actions}</div>
        </div>
        <div className={heroStyles.art}>
          {'sticker' in art ? (
            <CourseVisual
              topic={art.sticker}
              landing
              eager
              sizes="(min-width: 1024px) 362px, 72vw"
              className={heroStyles.visual}
            />
          ) : (
            <>
              <CourseVisual landing className={heroStyles.visual} />
              {art.flags.slice(0, 3).map((language, index) => (
                // The box places the flag: Flag (a Sticker) sets its own position.
                <span
                  key={language}
                  className={[styles.flag, styles[`flag${index + 1}`], landing.art].join(' ')}
                >
                  <Flag language={language} eager />
                </span>
              ))}
            </>
          )}
          {bubble && (
            <CountBubble
              number={bubble.number}
              label={bubble.label}
              className={[heroStyles.bubble, landing.badge].join(' ')}
            />
          )}
        </div>
      </div>
    </div>
  )
}
