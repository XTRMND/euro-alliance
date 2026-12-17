import type { SerializedListItemNode } from '@payloadcms/richtext-lexical'
import type { JSXConvertersFunction } from '@payloadcms/richtext-lexical/react'
import { RichText } from '@/components/richtext/RichText'
import { withHighlight } from '@/components/patterns/Highlight'
import { List } from '@/components/patterns/List'
import { Sticker, type StickerTopic } from '@/components/visuals/Sticker'
import { Tape } from '@/components/visuals/Tape'
import { notebookColumns } from '@/lib/notebook'
import type { Profession } from '@/payload-types'
import styles from './Notebook.module.css'

// Long text / Notebook (592:409, on the profession page 594:6116 / 595:5590): the profession's free
// text on a taped, ruled sheet with a sand margin line. H2 → Extra Condensed with the highlighter
// on its last word; paragraphs on the ruled line height (32, 28 on a phone); H3 → Extra Condensed
// Bold; bullets → sand ticks; links → underlined brand blue; a quote → a handwritten note (Caveat,
// after the page has loaded) with an arrow, slightly tilted. The profession's sticker sits on the
// corner: the hero's sticker, so the same meaning.
//
// `wide` (902:1803, Trello #56) is the sheet across the page where there's no brochure beside it,
// on a programme's page: two columns from 1024px, the heading, the first paragraph and the note on
// the left, the ticks and the rest on the right, level with the first paragraph
// (src/lib/notebook.ts). Below 1024px it is the one-column sheet of the phone frames (Trello #69):
// the parts stack with the note last, and there is no sticker on the corner.

type LongText = NonNullable<Profession['longText']>

type TextChild = { type?: string; text?: string; children?: TextChild[] }

const plainText = (nodes: TextChild[] = []): string =>
  nodes.map((node) => node.text ?? plainText(node.children)).join('')

/** The arrow before the handwritten note (592:241), in the text colour. */
function Arrow() {
  return (
    <svg className={styles.arrow} width="40" height="22" viewBox="0 0 40 22" aria-hidden="true">
      <path d="M2 4C14 18 26 18 36 10" />
      <path d="M30 6L37 9.5L31 15" />
    </svg>
  )
}

export function Notebook({
  text,
  topic,
  headingId,
  wide = false,
}: {
  text: LongText
  topic?: StickerTopic | null
  headingId?: string
  wide?: boolean
}) {
  // The first H2 takes headingId (found before rendering: converters must not keep state).
  const firstH2 = (text.root.children as { type?: string; tag?: string }[]).find(
    (node) => node.type === 'heading' && node.tag === 'h2',
  )
  const converters: JSXConvertersFunction = ({ defaultConverters }) => ({
    ...defaultConverters,
    heading: ({ node, nodesToJSX }) => {
      if (node.tag === 'h2') {
        const words = plainText(node.children as TextChild[]).trim()
        const last = words.split(/\s+/).at(-1)
        const id = (node as unknown) === firstH2 ? headingId : undefined
        return (
          <h2 className={styles.h2} id={id}>
            {words.includes(' ') ? withHighlight(words, last) : withHighlight(words, words)}
          </h2>
        )
      }
      const Tag = node.tag === 'h3' ? 'h3' : 'h4'
      return <Tag className={styles.h3}>{nodesToJSX({ nodes: node.children })}</Tag>
    },
    list: (args) => {
      const { node, nodesToJSX } = args
      if (node.listType !== 'bullet' && node.listType !== 'check') {
        const Default = defaultConverters.list
        return typeof Default === 'function' ? Default(args) : null
      }
      const items = node.children.map((item) => ({
        text: nodesToJSX({ nodes: (item as SerializedListItemNode).children }),
      }))
      return <List marker="check" items={items} className={styles.list} />
    },
    quote: ({ node, nodesToJSX }) => (
      <blockquote className={styles.note}>
        <Arrow />
        <p className={styles.noteText}>{nodesToJSX({ nodes: node.children })}</p>
      </blockquote>
    ),
  })

  const columns = wide ? notebookColumns(text.root.children) : null
  const parts = ['heading', 'left', 'right', 'note']

  return (
    <article className={[styles.sheet, wide && styles.wide].filter(Boolean).join(' ')}>
      <span className={styles.rules} aria-hidden="true" />
      <Tape className={styles.tapeLeft} />
      <Tape className={styles.tapeRight} />
      {topic && (
        <span className={styles.sticker}>
          <Sticker topic={topic} sizes="120px" />
        </span>
      )}
      {columns ? (
        <div className={styles.columns}>
          {[columns.heading, columns.left, columns.right, columns.note].map(
            (children, i) =>
              children.length > 0 && (
                <div key={i} className={styles.body} data-part={parts[i]}>
                  <RichText
                    data={{ ...text, root: { ...text.root, children } }}
                    converters={converters}
                    disableContainer
                  />
                </div>
              ),
          )}
        </div>
      ) : (
        <div className={styles.body}>
          <RichText data={text} converters={converters} disableContainer />
        </div>
      )}
    </article>
  )
}
