import * as cheerio from 'cheerio'
import { typeset } from './html-to-lexical'

// The old «Проекти» page (euro-alliance.net/About-us/Projects, Trello #37), read as written: a
// `section.full-width-section` per project, its text in `.full-text-container` under an <h2>,
// the logo strip or a picture beside it. BG06RDNP001-1.001-0031 has two more sections, its
// procurement notices, each with its documents. Text only, in plain paragraphs: the old page sets
// whole projects in bold and links an enrolment form for a project that has ended (dropped).

export type OldSection = {
  /** The section's headings, in order (the overlay's and the text's). */
  headings: string[]
  /** The text's heading: the project's or the notice's title. */
  title: string
  /** The text, one paragraph per line, the title left out. */
  lines: string[]
  /** Links to documents (PDF, DOC, DOCX), as written. */
  documents: { label: string; href: string }[]
  /** The pictures in the section, as written. */
  images: string[]
}

export type ProjectBlock = { type: 'paragraph' | 'h3'; text: string }

export type OldProject = {
  blocks: ProjectBlock[]
  /** The funding statement and the EU disclaimer, as written, one per line. */
  disclaimer: string[]
  documents: { title: string; href: string }[]
  /** Lines left out, for the report. */
  dropped: string[]
}

const clean = (text: string) => typeset(text.replace(/\s+/g, ' ').trim())

/** Every section of the page, in order. */
export function oldSections(html: string, base: string): OldSection[] {
  const $ = cheerio.load(html)
  return $('section.full-width-section')
    .toArray()
    .map((section) => {
      const $section = $(section)
      const text = $section.find('.full-text-container').first().clone()
      const headings = $section
        .find('h2, h3')
        .toArray()
        .map((h) => clean($(h).text()))
        .filter(Boolean)
      const title = clean(text.find('h2').first().text())
      text.find('h2').first().remove()
      text.find('[class^="separator"]').remove()
      const documents = text
        .find('a[href]')
        .toArray()
        .map((a) => ({ label: clean($(a).text()), href: new URL($(a).attr('href')!, base).href }))
        .filter(({ href }) => /\.(pdf|docx?)$/i.test(new URL(href).pathname))
      text.find('br').replaceWith('\n')
      text.find('p, div, h2, h3, h4, h5, li').each((_, el) => {
        $(el).append('\n')
      })
      const lines = text.text().split('\n').map(clean).filter(Boolean)
      const images = $section
        .find('img[src]')
        .toArray()
        .map((img) => new URL($(img).attr('src')!, base).href)
      return { headings, title, lines, documents, images }
    })
}

const disclaimerLine =
  /^(Този документ е създаден|Цялата отговорност|Проект\s*№?\s*BG\S+,?\s+финансиран)/
const separator = /^-{3,}|^(www\.)?eufunds\.bg$|^Проект\s*№?\s*BG[\w.-]+$/i
const enrolment = /^МОЛЯ ПОПЪЛНЕТЕ/
const documentsLabel = /^Документи( по процедурата)?\s*:$/
/** The title again at the top of the text, or the title in capitals. */
const sameText = (a: string, b: string) =>
  a.toLocaleLowerCase('bg').replace(/[^\p{L}\p{N}]+/gu, '') ===
  b.toLocaleLowerCase('bg').replace(/[^\p{L}\p{N}]+/gu, '')

/** The section whose headings contain the phrase. */
export function findSection(sections: OldSection[], phrase: string): OldSection | undefined {
  return sections.find((section) => section.headings.some((h) => h.includes(phrase)))
}

/**
 * A project's text from its section and its notices: paragraphs, each notice under its heading
 * with its date, the documents (a notice's titled with its date), and the disclaimer.
 */
export function oldProject(section: OldSection, notices: OldSection[] = []): OldProject {
  const project: OldProject = { blocks: [], disclaimer: [], documents: [], dropped: [] }
  const take = (lines: string[], title: string, labels: string[] = []) => {
    for (const line of lines) {
      if (sameText(line, title) || labels.includes(line)) continue
      if (disclaimerLine.test(line)) {
        if (!project.disclaimer.includes(line)) project.disclaimer.push(line)
      } else if (separator.test(line) || documentsLabel.test(line)) continue
      else if (enrolment.test(line)) project.dropped.push(line)
      else project.blocks.push({ type: 'paragraph', text: line })
    }
  }
  take(section.lines, section.title)
  for (const notice of notices) {
    // «ОБЯВА ЗА ПРОВЕЖДАНЕ НА ПРОЦЕДУРА…, съгл. ПМС №160/01.07.2016 г.», and «ВТОРА ОБЯВА…» in the
    // second notice's text: in sentence case up to the comma, the rest as written.
    const second = notice.lines.find((line) => /^ВТОРА ОБЯВА/i.test(line))
    const [lead, ...rest] = notice.title.split(', ')
    const words = `${second ? 'Втора ' : ''}${lead}`.toLocaleLowerCase('bg')
    const heading = [words[0].toLocaleUpperCase('bg') + words.slice(1), ...rest].join(', ')
    const date = notice.lines.join(' ').match(/Публикувано:\s*(\d{2}\.\d{2}\.\d{4})/)?.[1]
    project.blocks.push({ type: 'h3', text: heading })
    take(
      notice.lines.filter((line) => !sameText(line, heading) && !sameText(line, notice.title)),
      notice.title,
      notice.documents.map((document) => document.label),
    )
    for (const { label, href } of notice.documents)
      project.documents.push({ title: date ? `${label} (обява от ${date} г.)` : label, href })
  }
  for (const { label, href } of section.documents) project.documents.push({ title: label, href })
  return project
}

/** Paragraphs and headings as a Lexical tree, the shape Payload's editor stores. */
export function projectLexical(blocks: ProjectBlock[]) {
  const text = (value: string) => ({
    type: 'text',
    text: value,
    format: 0,
    style: '',
    mode: 'normal',
    detail: 0,
    version: 1,
  })
  return {
    root: {
      type: 'root',
      format: '',
      indent: 0,
      version: 1,
      direction: 'ltr',
      children: blocks.map((block) =>
        block.type === 'h3'
          ? {
              type: 'heading',
              tag: 'h3',
              format: '',
              indent: 0,
              version: 1,
              direction: 'ltr',
              children: [text(block.text)],
            }
          : {
              type: 'paragraph',
              format: '',
              indent: 0,
              version: 1,
              direction: 'ltr',
              textFormat: 0,
              textStyle: '',
              children: [text(block.text)],
            },
      ),
    },
  }
}
