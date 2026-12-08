// The geometry of About's «История» journey (766:627 / 766:738, Trello #45): one dotted line that
// winds through the milestones, four to a row on a wide screen, turning at the row's end and
// coming back the other way (a snake). The curves are fitted to Figma's path (766:636), which is
// drawn for four stops; here they repeat for any number. Units are the frame's: a stop's column is
// 320 wide, the line's band 150 tall, a stop's anchor in the middle of its column at 75.

export const journeyPerRow = 4
export const journeyColumn = 320
export const journeyBand = 150
const anchorY = 75

type Point = [dx: number, y: number]

/** From the left edge, with the first curl, to the first stop (x relative to the stop). */
const leadIn: Point[] = [
  [-154, 112],
  [-139.6, 91],
  [-137.9, 48.1],
  [-106, 48],
  [-87.1, 50.3],
  [-92.8, 84.1],
  [-112, 78],
  [-115.4, 76.6],
  [-116.4, 71.5],
  [-113.5, 68.7],
  [-78.4, 48.7],
  [-35.4, 62.6],
  [0, anchorY],
]

/** Into a row that continues the row above: down from the turn, into the first stop. */
const leadInContinued: Point[] = [
  [-92, 35],
  [-92, 77],
  [-40, 61],
  [0, anchorY],
]

/** From one stop to the next: a dip, a rise with the second curl, a shallow wave; then again. */
const between: Point[][] = [
  [
    [102.5, 110],
    [217.6, 110.7],
    [journeyColumn, anchorY],
  ],
  [
    [52.9, 59.8],
    [110.9, 22.2],
    [166, 48],
    [197.6, 63.1],
    [159.5, 106.6],
    [138, 82],
    [134.5, 78.5],
    [135, 73.5],
    [138.4, 71.2],
    [194.6, 43.3],
    [262.2, 59.2],
    [journeyColumn, anchorY],
  ],
  [
    [106.1, 102.8],
    [215.6, 30.1],
    [journeyColumn, anchorY],
  ],
]

/** From the last stop up to the paper plane. */
const leadOut: Point[] = [
  [41.3, 94.8],
  [94.6, 89],
  [126, 54],
]

/** From a row's last stop into the turn, heading down to the next row. */
const turnDown: Point[] = [
  [40, 89],
  [92, 73],
  [92, 115],
]

/** Where the turn between two rows runs, from a row's last stop: x, and its two ends' y. */
export const journeyTurn = { dx: 92, from: 115, to: 35 }

const round = (n: number) => Math.round(n * 10) / 10
const at = (x: number, points: Point[]) =>
  points.map(([dx, y]) => `${round(x + dx)} ${round(y)}`).join(' ')

export type JourneyRow = {
  /** The row's milestones, as indexes into the list, in the line's order. */
  stops: number[]
  /** The line runs right to left (every second row). */
  reversed: boolean
  /** The row's line, drawn left to right in a `width` × 150 box (mirrored when reversed). */
  path: string
  width: number
  /** The paper plane's top left corner in that box, on the last row. */
  plane: { x: number; y: number } | null
}

/** The x of a stop's anchor in its row's box, by its place in the row. */
export const stopX = (place: number) => journeyColumn * (place + 0.5)

/**
 * The rows of the journey: `perRow` milestones each, every second row reversed, each with the
 * path of its piece of the line. Every row is `columns` wide: `perRow`, or fewer when there are
 * fewer milestones than that.
 */
export function journeyRows(count: number, perRow = journeyPerRow): JourneyRow[] {
  const columns = Math.min(count, perRow)
  const rows: JourneyRow[] = []
  for (let first = 0, row = 0; first < count; first += perRow, row++) {
    const stops = Array.from({ length: Math.min(perRow, count - first) }, (_, i) => first + i)
    const last = first + stops.length === count
    let path = `M${at(stopX(0), (row ? leadInContinued : leadIn).slice(0, 1))} C${at(
      stopX(0),
      (row ? leadInContinued : leadIn).slice(1),
    )}`
    // The curves between the stops carry on from the row above, so the line never repeats a
    // shape where it turns.
    stops.slice(1).forEach((stop, i) => {
      path += ` C${at(stopX(i), between[(stop - 1) % between.length])}`
    })
    const end = stopX(stops.length - 1)
    path += ` C${at(end, last ? leadOut : turnDown)}`
    rows.push({
      stops,
      reversed: row % 2 === 1,
      path,
      width: columns * journeyColumn,
      plane: last ? { x: end + leadOut[2][0] - 10, y: leadOut[2][1] - 36 } : null,
    })
  }
  return rows
}

// `--ease-out` of tokens.css (a unit test keeps the two the same).
export const easeOut = [0.22, 1, 0.36, 1] as const

const bezier = (s: number, a: number, b: number) =>
  3 * (1 - s) ** 2 * s * a + 3 * (1 - s) * s ** 2 * b + s ** 3

/** The share of an ease-out animation's time at which it has covered `progress` of its way. */
export function easeOutTime(progress: number): number {
  const [x1, y1, x2, y2] = easeOut
  if (progress <= 0) return 0
  if (progress >= 1) return 1
  let low = 0
  let high = 1
  for (let i = 0; i < 40; i++) {
    const middle = (low + high) / 2
    if (bezier(middle, y1, y2) < progress) low = middle
    else high = middle
  }
  return bezier((low + high) / 2, x1, x2)
}

/** How long a row's line takes to draw itself, in ms: `--motion-draw` of tokens.css. */
export const journeyDraw = 1400

/**
 * When the line reaches each milestone, in ms from the moment its row starts to draw: the rows
 * draw one after another, each over `journeyDraw` with the ease-out curve, and a stop's sticker
 * appears as the line comes to its near edge.
 */
export function stopDelays(rows: JourneyRow[]): number[] {
  const delays: number[] = []
  rows.forEach((row) => {
    row.stops.forEach((stop, place) => {
      const reached = (stopX(place) - 50) / row.width
      delays[stop] = Math.round(journeyDraw * easeOutTime(reached))
    })
  })
  return delays
}
