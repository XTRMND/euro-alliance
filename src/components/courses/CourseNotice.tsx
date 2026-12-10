import type { ReactNode } from 'react'
import { Sticker, type StickerTopic } from '@/components/visuals/Sticker'
import styles from './CourseNotice.module.css'

// Course notice (580:5954; Trello #28, #55): on the page of a course switched off with «Остави
// страницата с бележка». A white card with a sand rule on its left: the course's sticker, faded,
// «В момента не се провежда» with a line, and the «Уведоми ме» form with «Запитване» under it.
// One column below 1024px. The page's «Уведоми ме» buttons scroll here.

export function CourseNotice({
  id,
  title,
  text,
  topic,
  form,
  inquiry,
}: {
  id: string
  title: string
  text: string
  topic?: StickerTopic | null
  form: ReactNode
  inquiry?: ReactNode
}) {
  return (
    <section className={styles.notice} aria-labelledby={`${id}-title`}>
      {topic && <Sticker topic={topic} sizes="96px" className={styles.sticker} />}
      <div className={styles.text}>
        <h2 id={`${id}-title`} className={styles.title}>
          {title}
        </h2>
        <p className={styles.line}>{text}</p>
      </div>
      <div className={styles.actions}>
        {form}
        {inquiry}
      </div>
    </section>
  )
}
