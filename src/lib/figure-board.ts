// The layout of About's «в цифри» pinboard (750:486 / 750:878, Trello #42 v3): which paper object
// each figure is and where it sits. The object comes from the figure's place in the list, never
// from its content, so the editors choose nothing but the order; the first figure is the hero.

export type BoardKind = 'hero' | 'ticket' | 'note' | 'navy' | 'card' | 'polaroid' | 'bubble'

export type BoardTile = {
  kind: BoardKind
  /** On the 12-column board (from 1024px): the first column, the columns and rows it takes. */
  column: number
  span: number
  row: number
  rows: 1 | 2
  /** On the 2-column board below: its place in the order, and whether it takes the whole row. */
  order: number
  wide: boolean
}

/** After the hero, the objects in the order the frame deals them. */
const dealt: BoardKind[] = ['ticket', 'note', 'navy', 'card', 'polaroid', 'bubble']

/** A bubble and a polaroid's panel hold a short value; a longer one gets the index card. */
const short = 5

const kindOf = (kind: BoardKind, chars: number): BoardKind =>
  (kind === 'bubble' || kind === 'polaroid') && chars > short ? 'card' : kind

/** The 2-column board's order: the hero, the note beside the navy tile, the ticket, the rest. */
const narrowOrder: Record<BoardKind, number> = {
  hero: 0,
  note: 1,
  navy: 2,
  ticket: 3,
  card: 4,
  bubble: 5,
  polaroid: 6,
}
const narrowWide: Record<BoardKind, boolean> = {
  hero: true,
  ticket: true,
  polaroid: true,
  note: false,
  navy: false,
  card: false,
  bubble: false,
}

/**
 * The tiles for the figures, by the length of each figure's value. Wide board, by count:
 * 1 → 12 · 2 → 6·6 · 3 → 4·5·3 · 4 → 4·4·2·2 (the frame) · 5 to 7 → the hero two rows tall beside
 * 4·2·2 and then 8, 4·4 or 3·3·2 (the frame) · 8 → 4·4·2·2 over 4·3·3·2 · more → index cards,
 * three columns each, on further rows.
 */
export function boardTiles(lengths: number[]): BoardTile[] {
  const count = lengths.length
  const tiles: Omit<BoardTile, 'order' | 'wide'>[] = []
  const place = (kind: BoardKind, column: number, span: number, row: number, rows: 1 | 2 = 1) =>
    tiles.push({ kind: kindOf(kind, lengths[tiles.length] ?? 0), column, span, row, rows })

  if (count === 1) place('hero', 1, 12, 1)
  else if (count === 2) {
    place('hero', 1, 6, 1)
    place('ticket', 7, 6, 1)
  } else if (count === 3) {
    place('hero', 1, 4, 1)
    place('ticket', 5, 5, 1)
    place('note', 10, 3, 1)
  } else if (count >= 4) {
    const tall = count >= 5 && count <= 7
    place('hero', 1, 4, 1, tall ? 2 : 1)
    place('ticket', 5, 4, 1)
    place('note', 9, 2, 1)
    place('navy', 11, 2, 1)
    if (count === 5) place('card', 5, 8, 2)
    if (count === 6) {
      place('card', 5, 4, 2)
      place('polaroid', 9, 4, 2)
    }
    if (count >= 7) {
      place('card', 5, 3, 2)
      place('polaroid', 8, 3, 2)
      place('bubble', 11, 2, 2)
    }
    // The eighth takes the place under the hero, which is one row tall for it.
    if (count >= 8) place('navy', 1, 4, 2)
    for (let extra = 8; extra < count; extra++) {
      place('card', 1 + ((extra - 8) % 4) * 3, 3, 3 + Math.floor((extra - 8) / 4))
    }
  }

  // Below 1024px: full rows and pairs. A half tile left without a partner takes the whole row.
  const ordered = tiles
    .map((tile, index) => ({ tile, index }))
    .sort((a, b) => narrowOrder[a.tile.kind] - narrowOrder[b.tile.kind] || a.index - b.index)
  const wide = new Map<number, boolean>()
  let open: number | null = null
  for (const { tile, index } of ordered) {
    if (narrowWide[tile.kind]) {
      if (open !== null) wide.set(open, true)
      open = null
      wide.set(index, true)
    } else if (open === null) {
      open = index
      wide.set(index, false)
    } else {
      wide.set(index, false)
      open = null
    }
  }
  if (open !== null) wide.set(open, true)
  const order = new Map(ordered.map(({ index }, position) => [index, position]))
  return tiles.map((tile, index) => ({
    ...tile,
    order: order.get(index)!,
    wide: wide.get(index)!,
  }))
}

export { dealt as boardKindsAfterHero }
