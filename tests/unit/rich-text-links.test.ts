import { describe, expect, it } from 'vitest'
import { retargetLinks } from '@/lib/rich-text-links'

// The FAQ's «безплатния входен тест» on an adults' language page with the free test's ticket
// (Trello #81, v0.99.0): a link to the wizard's «Тест за ниво» leads to the ticket.

const wizard = '/contact-us?tema=test-za-nivo'
const text = (url: string, linkType = 'custom') => ({
  root: {
    type: 'root',
    children: [
      {
        type: 'paragraph',
        children: [
          { type: 'text', text: 'Направете ' },
          {
            type: 'link',
            fields: { url, linkType, newTab: true },
            children: [{ type: 'text', text: 'безплатния входен тест' }],
          },
        ],
      },
    ],
  },
})
const linkOf = (data: ReturnType<typeof text>) =>
  data.root.children[0].children[1] as {
    fields: { url: string; linkType: string; newTab: boolean }
    children: unknown[]
  }

describe('retargetLinks', () => {
  it('sends a link to the address to the other one, in the same tab', () => {
    const before = text(wizard)
    const after = retargetLinks(before, wizard, '#vhoden-test')
    expect(linkOf(after).fields).toEqual({ url: '#vhoden-test', linkType: 'custom', newTab: false })
    expect(linkOf(after).children).toEqual(linkOf(before).children)
    // The stored text is untouched.
    expect(linkOf(before).fields.url).toBe(wizard)
  })

  it('leaves other addresses, internal links and texts without links as they are', () => {
    expect(retargetLinks(text('/contact-us'), wizard, '#vhoden-test')).toEqual(text('/contact-us'))
    expect(retargetLinks(text(wizard, 'internal'), wizard, '#x')).toEqual(text(wizard, 'internal'))
    expect(retargetLinks(null, wizard, '#x')).toBeNull()
  })
})
