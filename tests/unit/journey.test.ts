import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { easeOut, easeOutTime, journeyDraw, journeyRows, stopDelays, stopX } from '@/lib/journey'

// The geometry of About's History journey (Trello #45): the rows of the snake, each row's piece
// of the line, and when the line reaches each milestone.

/** The points a path passes through: the end of its move and of each curve. */
const nodes = (path: string) =>
  path
    .split(' C')
    .map((part) => part.replace(/^M/, '').trim().split(' ').map(Number))
    .map((numbers) => numbers.slice(-2))

describe('journeyRows', () => {
  it('keeps four milestones on one row, with the plane at the end', () => {
    const rows = journeyRows(4)
    expect(rows).toHaveLength(1)
    expect(rows[0]).toMatchObject({ stops: [0, 1, 2, 3], reversed: false, width: 1280 })
    // Figma's line (766:636): from (6, 112) through each column's middle to (1246, 54), where
    // the plane sits (1236, 18).
    const points = nodes(rows[0].path)
    expect(points[0]).toEqual([6, 112])
    for (const place of [0, 1, 2, 3]) expect(points).toContainEqual([stopX(place), 75])
    expect(points.at(-1)).toEqual([1246, 54])
    expect(rows[0].plane).toEqual({ x: 1236, y: 18 })
  })

  it('makes the row as wide as its milestones when there are fewer than four', () => {
    const [row] = journeyRows(3)
    expect(row.width).toBe(960)
    expect(nodes(row.path).at(-1)).toEqual([stopX(2) + 126, 54])
  })

  it('turns after four and runs the next row back', () => {
    const rows = journeyRows(6)
    expect(rows.map((row) => row.stops)).toEqual([
      [0, 1, 2, 3],
      [4, 5],
    ])
    expect(rows.map((row) => row.reversed)).toEqual([false, true])
    expect(rows.map((row) => row.width)).toEqual([1280, 1280])
    // The first row ends in the turn, heading down, with no plane; the second starts under it
    // (both 92 from their stop, the second mirrored on the page) and carries the plane.
    expect(rows[0].plane).toBeNull()
    expect(nodes(rows[0].path).at(-1)).toEqual([stopX(3) + 92, 115])
    expect(nodes(rows[1].path)[0]).toEqual([stopX(0) - 92, 35])
    expect(rows[1].plane).not.toBeNull()
  })

  it('copes with no milestones and with nine', () => {
    expect(journeyRows(0)).toEqual([])
    const rows = journeyRows(9)
    expect(rows.map((row) => row.stops.length)).toEqual([4, 4, 1])
    expect(rows.map((row) => row.reversed)).toEqual([false, true, false])
    for (const row of rows) expect(row.path).not.toMatch(/NaN|undefined/)
  })
})

describe('the line’s timing', () => {
  it('uses the ease-out curve and the draw time of tokens.css', () => {
    const tokens = readFileSync('src/styles/tokens.css', 'utf8')
    const curve = tokens.match(/--ease-out:\s*cubic-bezier\(([^)]+)\)/)?.[1]
    expect(curve?.split(',').map(Number)).toEqual([...easeOut])
    expect(tokens).toContain(`--motion-draw: ${journeyDraw}ms;`)
  })

  it('finds when an ease-out animation has covered a share of its way', () => {
    expect(easeOutTime(0)).toBe(0)
    expect(easeOutTime(1)).toBe(1)
    // Ease-out covers most of the way early: half of it well before half the time.
    expect(easeOutTime(0.5)).toBeGreaterThan(0.1)
    expect(easeOutTime(0.5)).toBeLessThan(0.3)
    expect(easeOutTime(0.9)).toBeGreaterThan(easeOutTime(0.5))
  })

  it('reaches the milestones of a row in order, within the draw', () => {
    const delays = stopDelays(journeyRows(6))
    expect(delays).toHaveLength(6)
    expect([...delays.slice(0, 4)].sort((a, b) => a - b)).toEqual(delays.slice(0, 4))
    for (const delay of delays) {
      expect(delay).toBeGreaterThanOrEqual(0)
      expect(delay).toBeLessThan(journeyDraw)
    }
    // The second row starts its own draw: its first stop is reached as early as the first row's.
    expect(delays[4]).toBe(delays[0])
  })
})
