import Link from 'next/link'
import buttons from '@/components/ui/Button.module.css'
import { Sticker, type StickerTopic } from '@/components/visuals/Sticker'
import styles from './ProfessionLink.module.css'
import landing from '@/styles/landing.module.css'
import { RevealOnScroll } from '@/components/visuals/RevealOnScroll'

// «Още по професията» (577:6337 / 579:5547): one card for the course's profession, its sticker,
// «Професия · 081105 · II и III степен», its name and the profession's other courses. The whole card
// is the name's link, stretched; «Към професията» looks like a Secondary button but is part of the
// card (one link per card, as the Program card's «Виж …» line).

type ProfessionLinkProps = {
  title: string
  kicker: string
  name: string
  href: string
  /** «Също по професията: …», when the profession has other courses. */
  text?: string | null
  cta: string
  topic?: StickerTopic | null
}

export function ProfessionLink({
  title,
  kicker,
  name,
  href,
  text,
  cta,
  topic,
}: ProfessionLinkProps) {
  return (
    <section
      className={[styles.section, landing.revealItems].join(' ')}
      aria-labelledby="profession-link-title"
    >
      <RevealOnScroll />
      <div className={styles.inner}>
        <h2 id="profession-link-title" className={styles.title}>
          {title}
        </h2>
        <article className={styles.card}>
          {topic && <Sticker topic={topic} sizes="110px" className={styles.sticker} />}
          <div className={styles.text}>
            <p className={styles.kicker}>{kicker}</p>
            <h3 className={styles.name}>
              <Link href={href} prefetch={false} className={styles.link}>
                {name}
              </Link>
            </h3>
            {text && <p className={styles.others}>{text}</p>}
          </div>
          <span
            aria-hidden="true"
            className={[buttons.button, buttons.secondary, styles.cta].join(' ')}
          >
            {cta}
          </span>
        </article>
      </div>
    </section>
  )
}
