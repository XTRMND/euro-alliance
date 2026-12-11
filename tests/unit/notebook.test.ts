import { describe, expect, it } from 'vitest'
import { externalUrl } from '@/lib/destinations'
import { notebookColumns } from '@/lib/notebook'

describe('the wide notebook’s columns', () => {
  const h2 = { type: 'heading', tag: 'h2' }
  const first = { type: 'paragraph' }
  const list = { type: 'list' }
  const second = { type: 'paragraph' }
  const quote = { type: 'quote' }
  const h3 = { type: 'heading', tag: 'h3' }

  it('puts the heading over the first paragraph, the rest on the right, the note last', () => {
    const columns = notebookColumns([h2, first, list, second, quote])
    expect(columns.heading).toEqual([h2])
    expect(columns.left).toEqual([first])
    expect(columns.left[0]).toBe(first)
    expect(columns.right).toEqual([list, second])
    expect(columns.right[1]).toBe(second)
    expect(columns.note).toEqual([quote])
  })

  it('keeps every block exactly once, whatever the text holds', () => {
    const blocks = [first, h3, list, h2, quote, second, quote]
    const { heading, left, right, note } = notebookColumns(blocks)
    expect([...heading, ...left, ...right, ...note]).toHaveLength(blocks.length)
    expect(right).toEqual([h3, list, second])
    expect(note).toEqual([quote, quote])
  })

  it('has no heading, no left text and no note when there is none', () => {
    expect(notebookColumns([list])).toEqual({ heading: [], left: [], right: [list], note: [] })
    expect(notebookColumns([])).toEqual({ heading: [], left: [], right: [], note: [] })
  })
})

describe('a button’s address on another site', () => {
  it('is an https address', () => {
    expect(externalUrl(' https://www.az.government.bg/bg/ ')?.hostname).toBe('www.az.government.bg')
  })

  it.each(['http://example.bg', 'javascript:alert(1)', '/vouchers', 'az.government.bg', '', null])(
    'is nothing for %s',
    (value) => {
      expect(externalUrl(value)).toBeUndefined()
    },
  )
})
