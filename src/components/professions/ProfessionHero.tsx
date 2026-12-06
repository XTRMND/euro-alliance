import type { ReactNode } from 'react'
import { Breadcrumb } from '@/components/patterns/Breadcrumb'
import { CountBubble } from '@/components/patterns/CountBubble'
import { withHighlight } from '@/components/patterns/Highlight'
import { CourseVisual } from '@/components/visuals/CourseVisual'
import type { StickerTopic } from '@/components/visuals/Sticker'
import heroStyles from '@/components/programs/ProgramHero.module.css'
import landing from '@/styles/landing.module.css'
import styles from './ProfessionHero.module.css'

// The profession page's hero (575:5570 / 576:5148): the programme pages' course-page hero (its
// layout and styles) with the profession's kicker («081 Селско стопанство · Код 081105 · II и III
// степен»), the name with its highlighted phrase on a line of its own, the degree tabs, the lead
// computed from the degree and its courses, and the Course visual with the profession's sticker
// and «N КУРСА». It lands like the programme heroes.

type ProfessionHeroProps = {
  breadcrumb: { label: string; href?: string }[]
  kicker: string
  name: string
  highlight?: string | null
  tabs: ReactNode
  lead: string
  actions: ReactNode
  topic?: StickerTopic | null
  bubble: { number: string; label: string } | null
}

export function ProfessionHero({
  breadcrumb,
  kicker,
  name,
  highlight,
  tabs,
  lead,
  actions,
  topic,
  bubble,
}: ProfessionHeroProps) {
  return (
    <div className={heroStyles.hero}>
      <div className={heroStyles.inner}>
        <div className={heroStyles.copy}>
          <div className={landing.copy}>
            <Breadcrumb items={breadcrumb} />
          </div>
          <p className={[styles.kicker, landing.copy].join(' ')}>{kicker}</p>
          <h1 className={[heroStyles.title, heroStyles.break, landing.rise].join(' ')}>
            {withHighlight(name, highlight)}
          </h1>
          {tabs && <div className={landing.copy}>{tabs}</div>}
          <p className={[heroStyles.lead, landing.copy].join(' ')}>{lead}</p>
          <div className={[heroStyles.actions, landing.copy].join(' ')}>{actions}</div>
        </div>
        <div className={heroStyles.art}>
          <CourseVisual
            topic={topic ?? undefined}
            landing
            eager
            sizes="(min-width: 1024px) 362px, 72vw"
            className={heroStyles.visual}
          />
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
