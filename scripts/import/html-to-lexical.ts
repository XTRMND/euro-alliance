import * as cheerio from 'cheerio'
import { treeWithoutDashes, withoutDashes } from './dashes'

// The old site's HTML → Payload's Lexical rich text (docs/content-import.md § 3.3). Inline styles,
// fonts, empty paragraphs and layout go; headings, paragraphs, lists, bold, italics, links and
// line breaks stay. The old site set nearly every line in <h3>: whole paragraphs, greetings, list
// items. One becomes an H2 (it feeds the news contents rail) only when it reads as a heading
// (settleHeadings); the rest become paragraphs and lists. Tables become a paragraph per row.
// Images inside the text are left out (the report lists them).

type Node = Record<string, unknown>

// The parts of cheerio's DOM nodes (domhandler) the conversion reads.
type AnyNode = { type: string; data?: string; children?: AnyNode[] }
type Element = AnyNode & { tagName: string; children: AnyNode[] }

export type LinkMapper = (href: string) => string

export type Converted = { root: Node; skippedImages: string[]; tables: number }

const element = { format: '', indent: 0, version: 1, direction: 'ltr' as const }

/**
 * Bulgarian typography: „…“ quotes, no-break spaces inside numbers and before г. and лв., and no
 * dash as punctuation (./dashes).
 */
export function typeset(text: string): string {
  return withoutDashes(text)
    .replace(/ /g, ' ')
    .replace(/"([^"\n]+)"/g, '„$1“')
    .replace(/(\d) (\d{3})(?!\d)/g, '$1 $2')
    .replace(/(\d) (г\.|лв)/g, '$1 $2')
}

const textNode = (text: string, format: number) => ({
  type: 'text',
  text,
  format,
  style: '',
  mode: 'normal',
  detail: 0,
  version: 1,
})

const paragraph = (children: Node[]) => ({
  type: 'paragraph',
  ...element,
  textFormat: 0,
  textStyle: '',
  children,
})

const formats: Record<string, number> = { strong: 1, b: 1, em: 2, i: 2, u: 8 }
const blockTags = new Set([
  'p',
  'div',
  'section',
  'article',
  'h1',
  'h2',
  'h3',
  'h4',
  'h5',
  'h6',
  'ul',
  'ol',
  'li',
  'blockquote',
  'table',
  'thead',
  'tbody',
  'tr',
  'td',
  'th',
  'hr',
  'figure',
  'center',
])

export function htmlToLexical(html: string, mapLink: LinkMapper = (href) => href): Converted {
  const $ = cheerio.load(`<body>${html}</body>`)
  const skippedImages: string[] = []
  let tables = 0

  /** Inline content → Lexical inline nodes. */
  function inline(nodes: AnyNode[], format = 0): Node[] {
    const out: Node[] = []
    for (const node of nodes) {
      if (node.type === 'text') {
        const text = typeset((node.data ?? '').replace(/\s+/g, ' '))
        if (text) out.push(textNode(text, format))
        continue
      }
      if (node.type !== 'tag') continue
      const el = node as Element
      const tag = el.tagName.toLowerCase()
      if (tag === 'br') out.push({ type: 'linebreak', version: 1 })
      else if (tag === 'img') skippedImages.push($(el as never).attr('src') ?? '')
      else if (tag === 'a') {
        const href = $(el as never)
          .attr('href')
          ?.trim()
        const children = inline(el.children, format)
        if (!href || /^javascript:/i.test(href) || children.length === 0) out.push(...children)
        else {
          const url = mapLink(href)
          out.push({
            type: 'link',
            fields: { linkType: 'custom', url, newTab: /^https?:/i.test(url) },
            ...element,
            version: 3,
            children,
          })
        }
      } else out.push(...inline(el.children, format | (formats[tag] ?? 0)))
    }
    return out
  }

  /** Trims the whitespace at the edges of a run of inline nodes; drops it if nothing is left. */
  function clean(nodes: Node[]): Node[] {
    const items = [...nodes]
    while (items[0]?.type === 'linebreak') items.shift()
    while (items.at(-1)?.type === 'linebreak') items.pop()
    if (items[0]?.type === 'text')
      items[0] = { ...items[0], text: String(items[0].text).trimStart() }
    const last = items.at(-1)
    if (last?.type === 'text')
      items[items.length - 1] = { ...last, text: String(last.text).trimEnd() }
    const text = items
      .map((n) => (n.type === 'text' ? String(n.text) : n.type === 'link' ? 'x' : ''))
      .join('')
    return text.trim() ? items.filter((n) => n.type !== 'text' || n.text !== '') : []
  }

  /** Block content → Lexical block nodes; loose inline runs become paragraphs. */
  function blocks(nodes: AnyNode[]): Node[] {
    const out: Node[] = []
    let run: AnyNode[] = []
    const flush = () => {
      const children = clean(inline(run))
      if (children.length) out.push(paragraph(children))
      run = []
    }
    for (const node of nodes) {
      const tag = node.type === 'tag' ? (node as Element).tagName.toLowerCase() : ''
      if (!blockTags.has(tag)) {
        run.push(node)
        continue
      }
      flush()
      const el = node as Element
      if (/^h[1-6]$/.test(tag)) {
        const children = clean(inline(el.children))
        if (!children.length) continue
        const text = $(el as never)
          .text()
          .replace(/\s+/g, ' ')
          .trim()
        const isHeading = text.length <= 80 && !$(el as never).find('br').length
        out.push(
          isHeading ? { type: 'heading', tag: 'h2', ...element, children } : paragraph(children),
        )
      } else if (tag === 'ul' || tag === 'ol') {
        const items = $(el as never)
          .find('li')
          .toArray()
          .map((li) =>
            clean(
              inline(
                (li as unknown as Element).children.filter(
                  (c) => !(c.type === 'tag' && /^(ul|ol)$/i.test((c as Element).tagName)),
                ),
              ),
            ),
          )
          .filter((children) => children.length)
        if (items.length)
          out.push({
            type: 'list',
            ...element,
            listType: tag === 'ol' ? 'number' : 'bullet',
            tag,
            start: 1,
            children: items.map((children, i) => ({
              type: 'listitem',
              ...element,
              value: i + 1,
              children,
            })),
          })
      } else if (tag === 'blockquote') {
        const children = clean(inline(el.children))
        if (children.length) out.push({ type: 'quote', ...element, children })
      } else if (tag === 'table') {
        tables++
        $(el as never)
          .find('tr')
          .each((_, tr) => {
            const cells = $(tr as never)
              .find('td, th')
              .toArray()
              .map((cell) => clean(inline((cell as unknown as Element).children)))
              .filter((cell) => cell.length)
            const children = cells.flatMap((cell, i) => (i ? [textNode(' · ', 0), ...cell] : cell))
            if (children.length) out.push(paragraph(children))
          })
      } else if (tag === 'hr') continue
      else out.push(...blocks(el.children))
    }
    flush()
    return out
  }

  const children = settleHeadings(blocks($('body').contents().toArray() as unknown as AnyNode[]))
  const root = treeWithoutDashes({ type: 'root', ...element, children })
  return { root, skippedImages, tables }
}

/** A list mark at the start of a line: a bullet, or a dash followed by a space. */
const listMark = /^\s*(?:[•▪◦►➢✓✔]|[-–—](?=\s))\s*/
/** A line that ends like a sentence, or starts like a signature («-Име»), isn't a heading. */
const sentenceLike = /[.!?…,;]["“»)]*\s*$|^\s*[-–—]/

const bulletList = (items: Node[][]): Node => ({
  type: 'list',
  ...element,
  listType: 'bullet',
  tag: 'ul',
  start: 1,
  children: items.map((children, i) => ({ type: 'listitem', ...element, value: i + 1, children })),
})

/** The node's children without the list mark the old site typed at the start of its text. */
function unmarked(node: Node): Node[] {
  const [first, ...rest] = node.children as Node[]
  if (first?.type !== 'text') return node.children as Node[]
  const text = String(first.text).replace(listMark, '')
  return text ? [{ ...first, text }, ...rest] : rest
}

const textOf = (node: Node | undefined) => (node ? plainText(node).trim() : '')

/** Lines the old site typed with a list mark («•», «- »), headings or paragraphs: a bullet list. */
function markedLists(nodes: Node[]): Node[] {
  const out: Node[] = []
  const marked = (node: Node | undefined) =>
    (node?.type === 'heading' || node?.type === 'paragraph') && listMark.test(textOf(node))
  for (let i = 0; i < nodes.length;) {
    if (!marked(nodes[i])) {
      out.push(nodes[i++])
      continue
    }
    const items: Node[][] = []
    for (; marked(nodes[i]); i++) items.push(unmarked(nodes[i]))
    out.push(bulletList(items))
  }
  return out
}

/**
 * The short lines blocks() kept as headings, settled by what's around them:
 * 1. lines with a list mark («•», «- ») in a row are a bullet list, paragraphs included;
 * 2. after a line that ends in «:», two or more short lines in a row are a bullet list (the
 *    partners of a project, the dates of a holiday);
 * 3. a line stays an H2 only alone (the blocks either side aren't short lines), with something
 *    after it, not ending like a sentence, not starting with a dash and without a link;
 * 4. such a line that ends in «:» introduces what follows («Изисквания за длъжността:», «Пет
 *    умения са важни за…:»): a bold paragraph, not a heading (the user, 17.12.2026: 20 of the
 *    seed's 34 headings were these);
 * 5. everything else is a paragraph.
 */
export function settleHeadings(blocks: Node[]): Node[] {
  const nodes = markedLists(blocks)
  const out: Node[] = []
  const text = textOf
  const hasLink = (node: Node): boolean =>
    node.type === 'link' || ((node.children as Node[] | undefined) ?? []).some(hasLink)
  const asParagraph = (node: Node) => paragraph(node.children as Node[])
  const bold = (node: Node): Node =>
    node.type === 'text'
      ? { ...node, format: Number(node.format) | formats.strong }
      : node.children
        ? { ...node, children: (node.children as Node[]).map(bold) }
        : node
  const asLeadIn = (node: Node) => paragraph((node.children as Node[]).map(bold))

  for (let i = 0; i < nodes.length;) {
    if (nodes[i].type !== 'heading') {
      out.push(nodes[i++])
      continue
    }
    let end = i
    while (nodes[end]?.type === 'heading') end++
    const run = nodes.slice(i, end)
    const alone = run.length === 1
    let afterColon = text(out.at(-1)).endsWith(':')

    for (let k = 0; k < run.length;) {
      const line = run[k]
      // Rule 2 needs two or more short lines from here.
      let stop = k
      while (afterColon && stop < run.length && !sentenceLike.test(text(run[stop]))) stop++
      if (stop - k >= 2) {
        out.push(bulletList(run.slice(k, stop).map((node) => node.children as Node[])))
        afterColon = false
        k = stop
        continue
      }
      const heading =
        alone && end < nodes.length && !sentenceLike.test(text(line)) && !hasLink(line)
      const leadIn = heading && text(line).endsWith(':')
      out.push(leadIn ? asLeadIn(line) : heading ? line : asParagraph(line))
      afterColon = text(line).endsWith(':')
      k++
    }
    i = end
  }
  return out
}

/** The plain text of converted rich text, for excerpts and the search index. */
export function plainText(root: Node): string {
  const walk = (node: Node): string =>
    typeof node.text === 'string'
      ? node.text
      : ((node.children as Node[] | undefined) ?? [])
          .map(walk)
          .join(node.type === 'root' ? '\n' : '')
  return walk(root)
    .replace(/[ \t]+/g, ' ')
    .trim()
}
