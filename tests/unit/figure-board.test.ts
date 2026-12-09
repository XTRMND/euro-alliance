import { describe, expect, it } from 'vitest'
import { boardTiles } from '@/lib/figure-board'

// About's «в цифри» pinboard (Trello #42 v3): which object each figure is, and where it sits.

const board = (...lengths: number[]) => boardTiles(lengths)
const spans = (tiles: ReturnType<typeof boardTiles>) =>
  tiles.map((tile) => `${tile.kind}:${tile.column}+${tile.span}@${tile.row}x${tile.rows}`)

describe('boardTiles', () => {
  it('lays seven figures out as the frame does: the hero two rows tall', () => {
    expect(spans(board(14, 9, 4, 1, 5, 4, 2))).toEqual([
      'hero:1+4@1x2',
      'ticket:5+4@1x1',
      'note:9+2@1x1',
      'navy:11+2@1x1',
      'card:5+3@2x1',
      'polaroid:8+3@2x1',
      'bubble:11+2@2x1',
    ])
  })

  it('lays four out in one row', () => {
    expect(spans(board(14, 9, 4, 1))).toEqual([
      'hero:1+4@1x1',
      'ticket:5+4@1x1',
      'note:9+2@1x1',
      'navy:11+2@1x1',
    ])
  })

  it('fills every row of twelve columns, from one figure to eight', () => {
    for (let count = 1; count <= 8; count++) {
      const tiles = boardTiles(Array.from({ length: count }, () => 3))
      expect(tiles).toHaveLength(count)
      expect(tiles[0].kind).toBe('hero')
      const rows = new Map<number, number>()
      for (const tile of tiles)
        for (let row = tile.row; row < tile.row + tile.rows; row++)
          rows.set(row, (rows.get(row) ?? 0) + tile.span)
      expect([...rows.values()], `${count} figures`).toEqual([...rows.values()].map(() => 12))
    }
  })

  it('gives a long value the index card where a bubble or a polaroid would be', () => {
    const tiles = board(14, 9, 4, 1, 5, 9, 14)
    expect(tiles[5].kind).toBe('card')
    expect(tiles[6].kind).toBe('card')
    expect(
      board(14, 9, 4, 1, 5, 5, 5)
        .map((tile) => tile.kind)
        .slice(5),
    ).toEqual(['polaroid', 'bubble'])
  })

  it('puts more than eight on further rows as index cards', () => {
    const tiles = boardTiles(Array.from({ length: 10 }, () => 3))
    expect(spans(tiles).slice(8)).toEqual(['card:1+3@3x1', 'card:4+3@3x1'])
  })

  it('pairs the half tiles on a phone and leaves no hole', () => {
    // Seven: hero · note + navy · ticket · card + bubble · polaroid (the frame).
    const seven = board(14, 9, 4, 1, 5, 4, 2)
    const order = [...seven].sort((a, b) => a.order - b.order)
    expect(order.map((tile) => tile.kind)).toEqual([
      'hero',
      'note',
      'navy',
      'ticket',
      'card',
      'bubble',
      'polaroid',
    ])
    expect(order.map((tile) => tile.wide)).toEqual([true, false, false, true, false, false, true])
    // Five: the index card has no partner, so it takes the row.
    const five = [...board(14, 9, 4, 1, 5)].sort((a, b) => a.order - b.order)
    expect(five.map((tile) => `${tile.kind}:${tile.wide}`)).toEqual([
      'hero:true',
      'note:false',
      'navy:false',
      'ticket:true',
      'card:true',
    ])
    // Three: the note alone takes the row.
    expect(board(4, 4, 4).find((tile) => tile.kind === 'note')!.wide).toBe(true)
  })
})
