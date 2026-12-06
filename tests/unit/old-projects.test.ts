import { describe, expect, it } from 'vitest'
import {
  findSection,
  oldProject,
  oldSections,
  projectLexical,
} from '../../scripts/import/old-projects'

// The old «Проекти» page's shape (Trello #37), with fake text: a section per project, its text
// under an <h2>, and a project's procurement notices in sections of their own.

const base = 'https://example.test/About-us/Projects'

const page = `
<section class="full-width-section">
  <h2 class="overlay">ТЕСТОВ ПРОЕКТ A</h2>
  <img src="/assets/test-strip.jpg" alt="">
  <div class="full-text-container">
    <h2>Тестов проект A</h2>
    <div class="separator-line"></div>
    <p><strong>ТЕСТОВ ПРОЕКТ A</strong></p>
    <p>Първи абзац.<br>Втори   ред.</p>
    <p>МОЛЯ ПОПЪЛНЕТЕ ЗАЯВКА</p>
    <p>---------------</p>
    <p>www.eufunds.bg</p>
    <p>Проект BG00TEST-1.001-0001, финансиран от Тестова програма.</p>
    <p>Цялата отговорност за съдържанието се носи от тест.</p>
  </div>
</section>
<section class="full-width-section">
  <div class="full-text-container">
    <h2>ОБЯВА ЗА ПРОВЕЖДАНЕ НА ТЕСТ, съгл. ПМС №1/01.01.2000 г.</h2>
    <p>Текст на обявата.</p>
    <p>Документи по процедурата:</p>
    <p><a href="/files/a.pdf">Покана</a></p>
    <p><a href="/files/b.docx">Оферта</a></p>
    <p><a href="/files/page.html">Друга страница</a></p>
    <p>Публикувано: 01.09.2021 г.</p>
  </div>
</section>
<section class="full-width-section">
  <div class="full-text-container">
    <h2>ОБЯВА ЗА ПРОВЕЖДАНЕ НА ТЕСТ, съгл. ПМС №1/01.01.2000 г.</h2>
    <p>ВТОРА ОБЯВА</p>
    <p>Цялата отговорност за съдържанието се носи от тест.</p>
    <p><a href="/files/c.pdf">Покана</a></p>
    <p>Публикувано: 05.10.2021г.</p>
  </div>
</section>`

describe('the old Projects page', () => {
  const sections = oldSections(page, base)

  it('reads each section: its headings, title, lines, documents and pictures', () => {
    expect(sections).toHaveLength(3)
    const [project, notice] = sections
    expect(project.headings).toEqual(['ТЕСТОВ ПРОЕКТ A', 'Тестов проект A'])
    expect(project.title).toBe('Тестов проект A')
    expect(project.lines).toContain('Първи абзац.')
    expect(project.lines).toContain('Втори ред.')
    expect(project.images).toEqual(['https://example.test/assets/test-strip.jpg'])
    // Only documents, made absolute; a link to a page isn't one.
    expect(notice.documents).toEqual([
      { label: 'Покана', href: 'https://example.test/files/a.pdf' },
      { label: 'Оферта', href: 'https://example.test/files/b.docx' },
    ])
  })

  it('finds a section by a phrase in its headings', () => {
    expect(findSection(sections, 'ТЕСТОВ ПРОЕКТ')).toBe(sections[0])
    expect(findSection(sections, 'няма такъв')).toBeUndefined()
  })

  it('keeps the text as written, sorts out the disclaimer and drops the enrolment line', () => {
    const project = oldProject(sections[0])
    expect(project.blocks).toEqual([
      { type: 'paragraph', text: 'Първи абзац.' },
      { type: 'paragraph', text: 'Втори ред.' },
    ])
    expect(project.disclaimer).toEqual([
      'Проект BG00TEST-1.001-0001, финансиран от Тестова програма.',
      'Цялата отговорност за съдържанието се носи от тест.',
    ])
    expect(project.dropped).toEqual(['МОЛЯ ПОПЪЛНЕТЕ ЗАЯВКА'])
    expect(project.documents).toEqual([])
  })

  it('puts each notice under its heading, its documents titled with its date', () => {
    const project = oldProject(sections[0], [sections[2], sections[1]])
    const headings = project.blocks.filter((block) => block.type === 'h3')
    // Typeset as the import's other text: a no-break space before «г.».
    expect(headings.map((block) => block.text)).toEqual([
      'Втора обява за провеждане на тест, съгл. ПМС №1/01.01.2000\u00a0г.',
      'Обява за провеждане на тест, съгл. ПМС №1/01.01.2000\u00a0г.',
    ])
    // The document labels and «Документи по процедурата:» aren't paragraphs.
    const texts = project.blocks.map((block) => block.text)
    expect(texts).not.toContain('Покана')
    expect(texts).not.toContain('Документи по процедурата:')
    expect(texts).toContain('Текст на обявата.')
    // The disclaimer is kept once, though the second notice repeats it.
    expect(project.disclaimer).toHaveLength(2)
    expect(project.documents).toEqual([
      { title: 'Покана (обява от 05.10.2021 г.)', href: 'https://example.test/files/c.pdf' },
      { title: 'Покана (обява от 01.09.2021 г.)', href: 'https://example.test/files/a.pdf' },
      { title: 'Оферта (обява от 01.09.2021 г.)', href: 'https://example.test/files/b.docx' },
    ])
  })

  it('stores paragraphs and headings in the shape of Payload’s editor', () => {
    const { root } = projectLexical([
      { type: 'h3', text: 'Заглавие' },
      { type: 'paragraph', text: 'Абзац' },
    ])
    expect(root.children.map((node) => node.type)).toEqual(['heading', 'paragraph'])
    expect(root.children[0]).toMatchObject({ tag: 'h3', children: [{ text: 'Заглавие' }] })
    expect(root.children[1]).toMatchObject({ children: [{ type: 'text', text: 'Абзац' }] })
  })
})
