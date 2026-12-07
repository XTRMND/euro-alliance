import { Img } from '@/components/ui/Img'
import { DuotoneImage } from '@/components/visuals/DuotoneImage'
import { Halftone } from '@/components/visuals/Halftone'
import type { Media } from '@/payload-types'
import styles from './MilestonePicture.module.css'

// A milestone's picture on History's stage (617:6313 / 619:5700, Trello #40): the halftone panel
// of Course visual (86:416) turned −2°, and the picture over it in a white border, turned 6°: a
// scan as it is, a photo in About's 45% tint (never dots over a photo: the panel is behind it).
// From CMS media only.

const sizes = '(min-width: 1024px) 300px, (min-width: 768px) 240px, 180px'

export function MilestonePicture({ media }: { media: Media }) {
  if (!media.url) return null
  return (
    <div className={styles.stage}>
      <span className={styles.panel}>
        <Halftone pattern="panel" />
      </span>
      <span className={styles.frame}>
        {media.kind === 'photo' ? (
          <DuotoneImage media={media} tint="about" sizes={sizes} />
        ) : (
          <Img src={media.url} alt={media.alt} fill sizes={sizes} className={styles.scan} />
        )}
      </span>
    </div>
  )
}
