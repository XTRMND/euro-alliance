import type { ReactNode } from 'react'
import euProjects from '@/assets/stickers/eu-projects.svg'
import heroStyles from '@/components/programs/ProgramHero.module.css'
import { Breadcrumb } from '@/components/patterns/Breadcrumb'
import { CountBubble } from '@/components/patterns/CountBubble'
import { withHighlight } from '@/components/patterns/Highlight'
import { Img } from '@/components/ui/Img'
import { CourseVisual } from '@/components/visuals/CourseVisual'
import landing from '@/styles/landing.module.css'
import styles from './ProjectsHero.module.css'

// The Projects page hero (567:5252 / 568:4870, Trello #37): the programme pages' course-page hero
// (its layout and styles), with the halftone panel and tape, the die-cut brand mark sticker
// («Brand mark sticker (EU projects)», exported as it is in Figma) over it, and the navy count
// bubble with the number of published projects. No photo. Like the programme heroes, the copy
// comes before the art on a phone (Figma's mobile frame puts the art first; PR 14 kept the
// buttons first everywhere). The mark settles as the course stickers do; the bubble turns in.

type ProjectsHeroProps = {
  breadcrumb: { label: string; href?: string }[]
  kicker?: string | null
  heading: string
  highlight?: string | null
  lead?: string | null
  actions: ReactNode
  bubble: { number: string; label: string } | null
}

export function ProjectsHero({
  breadcrumb,
  kicker,
  heading,
  highlight,
  lead,
  actions,
  bubble,
}: ProjectsHeroProps) {
  return (
    <div className={heroStyles.hero}>
      <div className={heroStyles.inner}>
        <div className={heroStyles.copy}>
          <div className={landing.copy}>
            <Breadcrumb items={breadcrumb} />
          </div>
          {kicker && <p className={[heroStyles.kicker, landing.copy].join(' ')}>{kicker}</p>}
          <h1 className={[heroStyles.title, landing.rise].join(' ')}>
            {withHighlight(heading, highlight)}
          </h1>
          {lead && <p className={[heroStyles.lead, landing.copy].join(' ')}>{lead}</p>}
          <div className={[heroStyles.actions, landing.copy].join(' ')}>{actions}</div>
        </div>
        <div className={heroStyles.art}>
          <CourseVisual landing className={heroStyles.visual} />
          <span className={styles.mark}>
            {/* The page's LCP element on a phone: loaded at once and preloaded, as the
                programme heroes' stickers are. */}
            <Img
              src={euProjects}
              alt=""
              unoptimized
              loading="eager"
              preload
              className={styles.image}
            />
          </span>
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
