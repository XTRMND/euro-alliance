import { getTranslations } from 'next-intl/server'
import { SectionHeading } from '@/components/patterns/SectionHeading'
import { Button } from '@/components/ui/Button'
import { RevealOnScroll } from '@/components/visuals/RevealOnScroll'
import { Sticker } from '@/components/visuals/Sticker'
import landing from '@/styles/landing.module.css'
import { Dropzone } from './Dropzone'
import { LanguagePair } from './LanguagePair'
import styles from './SendDocument.module.css'
import { SendDocumentLink } from './SendDocumentLink'

// «Изпратете документ»: the homepage's «Преводи и легализация» (51:295 / 115:825), and the same
// block on the Translations page (172:2255 / 175:2064: paper, the sticker on a phone only). Copy and steps come from the page; the languages
// from the `translation` global (with fewer than two the pair is hidden). The button and the
// dropzone open the contact wizard on the translations topic.

type SendDocumentProps = {
  title: string
  lead?: string | null
  steps: string[]
  languages: string[]
  /** The button; without `href` it opens the wizard with the chosen pair. */
  cta?: { label: string; href?: string }
  id: string
  /** The section's id, for links to it. */
  anchor?: string
  /** White on the homepage, paper on the Translations page (172:2255). */
  tone?: 'white' | 'paper'
  /** The Translations page shows the dropzone's sticker on a phone only (Figma). */
  artOnMobileOnly?: boolean
  /** Fades up the first time it comes into view (the homepage's sections below the hero). */
  reveal?: boolean
}

export async function SendDocument({
  title,
  lead,
  steps,
  languages,
  cta,
  id,
  anchor,
  tone = 'white',
  artOnMobileOnly = false,
  reveal = false,
}: SendDocumentProps) {
  const t = await getTranslations('sendDocument')
  const hasPair = languages.length >= 2
  const initial = hasPair ? { from: languages[0], to: languages[1] } : undefined

  return (
    <section
      id={anchor}
      className={[styles.section, tone === 'paper' && styles.paper].filter(Boolean).join(' ')}
      aria-labelledby={id}
    >
      {/* With `reveal` the section's parts fade up; without it (the Translations page, where the
          form stays still) only the dropzone settles, as a sheet put on the desk. */}
      <RevealOnScroll />
      <div className={[styles.inner, reveal && landing.revealItems].filter(Boolean).join(' ')}>
        <div className={styles.copy}>
          <SectionHeading title={title} lead={lead} id={id} />
          {hasPair && (
            <LanguagePair languages={languages} labels={{ from: t('from'), to: t('to') }} />
          )}
          {steps.length > 0 && (
            <ol className={styles.steps}>
              {steps.map((step, i) => (
                <li key={i} className={styles.step}>
                  <span className={styles.number}>{i + 1}</span>
                  {step}
                </li>
              ))}
            </ol>
          )}
          {cta &&
            (cta.href ? (
              <Button href={cta.href} className={styles.cta}>
                {cta.label}
              </Button>
            ) : (
              <SendDocumentLink label={cta.label} initial={initial} className={styles.cta} />
            ))}
        </div>
        <div className={reveal ? styles.drop : [styles.drop, styles.settle].join(' ')}>
          <Dropzone
            art={
              <Sticker
                topic="translation"
                sizes="143px"
                className={[styles.dropArt, artOnMobileOnly && styles.artMobile]
                  .filter(Boolean)
                  .join(' ')}
              />
            }
            labels={{ title: t('dropTitle'), hint: t('dropHint'), choose: t('chooseFile') }}
            initial={initial}
          />
        </div>
      </div>
    </section>
  )
}
