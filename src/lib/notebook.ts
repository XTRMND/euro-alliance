// The wide notebook's parts (902:1803, Trello #56): the sheet's text is one rich text, split by
// what its blocks are. The heading: the first H2, over the left column. Left: the first paragraph
// and the handwritten notes (quotes). Right: everything else, in its order (the ticks, then the
// further paragraphs), starting level with the left column whatever the heading's height. On a
// narrow screen the three stack: heading, left, right.

type Block = { type?: string; tag?: string }

export function notebookColumns<T extends Block>(
  blocks: T[],
): { heading: T[]; left: T[]; right: T[] } {
  const heading = blocks.find((block) => block.type === 'heading' && block.tag === 'h2')
  const paragraph = blocks.find((block) => block.type === 'paragraph')
  const quotes = blocks.filter((block) => block.type === 'quote')
  const left = [...(paragraph ? [paragraph] : []), ...quotes]
  return {
    heading: heading ? [heading] : [],
    left,
    right: blocks.filter((block) => block !== heading && !left.includes(block)),
  }
}
