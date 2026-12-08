import type { ReactNode } from 'react'
import projectFolder from '@/assets/stickers/project-folder.svg'
import heroStyles from '@/components/programs/ProgramHero.module.css'
import { Breadcrumb } from '@/components/patterns/Breadcrumb'
import { CountBubble } from '@/components/patterns/CountBubble'
import { withHighlight } from '@/components/patterns/Highlight'
import { Img } from '@/components/ui/Img'
import { CourseVisual } from '@/components/visuals/CourseVisual'
import landing from '@/styles/landing.module.css'
import styles from './ProjectsHero.module.css'

// The Projects page hero (743:701 / 743:812, Trello #44; first 567:5252, Trello #37): the programme
// pages' course-page hero (its layout and styles), with the halftone panel and tape, the die-cut
// project-folder sticker (737:471, exported as it is in Figma: its fills are the tokens' values)
// over it, and the navy count bubble with the number of published projects. No photo. The copy
// comes before the art on a phone, as in the frame. The folder settles as the course stickers do;
// the bubble turns in.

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
        <div className={[heroStyles.art, styles.art].join(' ')}>
          <CourseVisual landing className={heroStyles.visual} />
          <span className={styles.folder} aria-hidden="true">
            {/* The page's LCP element on a phone: loaded at once and preloaded, as the
                programme heroes' stickers are. */}
            <Img
              src={projectFolder}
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
              className={[heroStyles.bubble, styles.bubble, landing.badge].join(' ')}
            />
          )}
        </div>
      </div>
    </div>
  )
}
