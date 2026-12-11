// The wide notebook's parts (902:1803, Trello #56): the sheet's text is one rich text, split by
// what its blocks are. The heading: the first H2, over the left column. Left: the first paragraph.
// Right: everything else but the handwritten notes, in its order (the ticks, then the further
// paragraphs), starting level with the left column whatever the heading's height. The notes
// (quotes): under the left text. On a narrow screen the four stack in this order, the notes last,
// as on the one-column sheet (Size=Mobile, 951:6024; Trello #69).

type Block = { type?: string; tag?: string }

export function notebookColumns<T extends Block>(
  blocks: T[],
): { heading: T[]; left: T[]; right: T[]; note: T[] } {
  const heading = blocks.find((block) => block.type === 'heading' && block.tag === 'h2')
  const paragraph = blocks.find((block) => block.type === 'paragraph')
  const note = blocks.filter((block) => block.type === 'quote')
  return {
    heading: heading ? [heading] : [],
    left: paragraph ? [paragraph] : [],
    right: blocks.filter(
      (block) => block !== heading && block !== paragraph && !note.includes(block),
    ),
    note,
  }
}
