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

type BrochureFile = Pick<File, 'title' | 'url' | 'filesize' | 'filename'>

export async function Brochure({
  file,
  name,
  topic,
}: {
  file: BrochureFile
  name: string
  topic?: StickerTopic | null
}) {
  const t = await getTranslations('profession.brochure')
  if (!file.url) return null
  return (
    <section className={styles.brochure} aria-labelledby="brochure-title">
      <div className={styles.sheets} aria-hidden="true">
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
      </div>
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
