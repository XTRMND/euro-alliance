import { getTranslations } from 'next-intl/server'
import { Button } from '@/components/ui/Button'
import { Sticker, type StickerTopic } from '@/components/visuals/Sticker'
import { Tape } from '@/components/visuals/Tape'
import { formatFileSize } from '@/lib/format'
import type { File } from '@/payload-types'
import styles from './Brochure.module.css'

// Brochure (572:320, on the profession page 594:6208 / 595:5688): the profession's PDF from «Сайт ›
// Файлове», three fanned sheets under a tape, then «Брошура», the file's title, «PDF · 1 MB» and «Изтегли брошурата» / «Отвори» (a new window). The cover is Figma's
// Cover=Sticker fallback, the profession's sticker and name: rendering the PDF's first page on the
// server isn't built, nor counting its pages (Figma's «4 стр.»), and the file has no description
// for Figma's line under the title. Hidden without a brochure. On
// hover or focus the front sheet straightens and lifts (0.25 s).
//
// Two layouts from 1024px (Trello #49): beside the notebook, the tall centred one (Size=Feature,
// 592:415); on its own (`alone`), the horizontal card (Size=Desktop, 572:245 in 829:6497): a white
// card 640 wide, the sheets on the left and the copy, left-aligned, on the right. Below 1024px
// both are the stacked, centred one.

type BrochureFile = Pick<File, 'title' | 'url' | 'filesize' | 'filename'>

export async function Brochure({
  file,
  name,
  topic,
  alone = false,
}: {
  file: BrochureFile
  name: string
  topic?: StickerTopic | null
  /** The section has no notebook: the horizontal card, centred. */
  alone?: boolean
}) {
  const t = await getTranslations('profession.brochure')
  if (!file.url) return null
  return (
    <section
      className={[styles.brochure, alone ? styles.alone : ''].filter(Boolean).join(' ')}
      aria-labelledby="brochure-title"
    >
      {/* The cover opens the PDF too, as «Отвори» does (the user, 09.12.2026). It's the same
          destination twice, so the keyboard and screen readers get the one named link below. */}
      <a
        href={file.url}
        target="_blank"
        rel="noopener"
        className={styles.sheets}
        aria-hidden="true"
        tabIndex={-1}
      >
        <span className={styles.back} />
        <span className={styles.middle} />
        <span className={styles.front}>
          {topic && (
            <span className={styles.sticker}>
              <Sticker topic={topic} sizes="140px" />
            </span>
          )}
          <span className={styles.coverName}>{name}</span>
        </span>
        <Tape className={styles.tape} />
      </a>
      <div className={styles.copy}>
        <p className={styles.kicker}>{t('kicker')}</p>
        <h2 className={styles.title} id="brochure-title">
          {file.title}
        </h2>
        {file.filesize ? (
          <p className={styles.meta}>{t('meta', { size: formatFileSize(file.filesize) })}</p>
        ) : null}
        <div className={styles.actions}>
          <Button href={file.url} download={file.filename ?? true}>
            {t('download')}
          </Button>
          <Button
            href={file.url}
            variant="link"
            target="_blank"
            rel="noopener"
            aria-label={t('openLabel')}
          >
            {t('open')}
          </Button>
        </div>
      </div>
    </section>
  )
}
