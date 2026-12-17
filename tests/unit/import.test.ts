import { describe, expect, it } from 'vitest'
import { htmlToLexical, plainText, typeset } from '../../scripts/import/html-to-lexical'

const types = (html: string) =>
  (htmlToLexical(html).root.children as { type: string; tag?: string }[]).map((node) =>
    node.tag ? `${node.type}:${node.tag}` : node.type,
  )

describe('htmlToLexical', () => {
  it('keeps short headings as H2 and turns paragraph-long h3 into paragraphs', () => {
    expect(types(`<h3>Test heading</h3><h3>${'Test text '.repeat(12)}</h3><p>Test</p>`)).toEqual([
      'heading:h2',
      'paragraph',
      'paragraph',
    ])
  })

  it('keeps a short line a heading only when it reads as one', () => {
    // Ends like a sentence, last in the text, carries a link, two in a row: paragraphs.
    expect(types('<h3>Test greeting !</h3><p>Test</p>')).toEqual(['paragraph', 'paragraph'])
    expect(types('<p>Test</p><h3>Test heading</h3>')).toEqual(['paragraph', 'paragraph'])
    expect(types('<h3><a href="/a">Test link</a></h3><p>Test</p>')).toEqual([
      'paragraph',
      'paragraph',
    ])
    expect(types('<h3>Test line A</h3><h3>Test line B</h3><p>Test</p>')).toEqual([
      'paragraph',
      'paragraph',
      'paragraph',
    ])
    expect(types('<h3>-Test Name</h3><p>Test</p>')).toEqual(['paragraph', 'paragraph'])
  })

  it('makes a lone line ending in «:» a bold lead-in, not a heading', () => {
    const { root } = htmlToLexical('<h3>Test lead-in:</h3><ul><li>Test A</li></ul>')
    const [lead] = root.children as { type: string; children: { format: number }[] }[]
    expect(lead.type).toBe('paragraph')
    expect(lead.children.every((child) => child.format & 1)).toBe(true)
    // «•» lines after it are its list (the old site's way of typing one).
    expect(types('<h3>Test skills:</h3><h3>• Test A</h3><h3>• Test B</h3><p>Test</p>')).toEqual([
      'paragraph',
      'list:ul',
      'paragraph',
    ])
  })

  it('turns short lines after a colon, and lines with list marks, into bullet lists', () => {
    const { root } = htmlToLexical(
      '<h3>Test partners:</h3><h3>Test A (X)</h3><h3>Test B (Y)</h3><h3>Test end.</h3>' +
        '<h3>• Test C</h3><h3>- Test D</h3><p>• Test E</p><p>Test</p>',
    )
    const nodes = root.children as { type: string; children: object[] }[]
    expect(nodes.map((node) => node.type)).toEqual([
      'paragraph',
      'list',
      'paragraph',
      'list',
      'paragraph',
    ])
    expect(nodes[1].children.map((item) => plainText(item as never))).toEqual([
      'Test A (X)',
      'Test B (Y)',
    ])
    expect(nodes[3].children.map((item) => plainText(item as never))).toEqual([
      'Test C',
      'Test D',
      'Test E',
    ])
  })

  it('drops empty paragraphs and keeps lists, bold and line breaks', () => {
    const { root } = htmlToLexical(
      '<p>&nbsp;</p><ul><li><strong>Test</strong> A</li><li>B</li></ul><p>A<br>B</p>',
    )
    expect(types('<p>&nbsp;</p><ul><li>A</li></ul><p>A<br>B</p>')).toEqual(['list:ul', 'paragraph'])
    const list = (root.children as { children: { children: { format: number }[] }[] }[])[0]
    expect(list.children[0].children[0].format).toBe(1)
  })

  it('rewrites links with the mapper and opens other sites in a new tab', () => {
    const { root } = htmlToLexical(
      '<p><a href="https://euro-alliance.net/Vouchers">A</a> <a href="https://example.com">B</a></p>',
      (href) => (href.includes('Vouchers') ? '/vouchers' : href),
    )
    const links = (
      root.children as { children: { type: string; fields?: { url: string; newTab: boolean } }[] }[]
    )[0].children.filter((n) => n.type === 'link')
    expect(links.map((link) => link.fields)).toEqual([
      { linkType: 'custom', url: '/vouchers', newTab: false },
      { linkType: 'custom', url: 'https://example.com', newTab: true },
    ])
  })

  it('turns table rows into paragraphs', () => {
    const converted = htmlToLexical(
      '<table><tr><td>A</td><td>1</td></tr><tr><td>B</td><td>2</td></tr></table>',
    )
    expect(converted.tables).toBe(1)
    expect(plainText(converted.root)).toBe('A · 1\nB · 2')
  })
})

describe('typeset', () => {
  it('sets Bulgarian quotes and no-break spaces', () => {
    expect(typeset('"Тест" 175 958 лв и 1999 г.')).toBe('„Тест“ 175 958 лв и 1999 г.')
  })
})
