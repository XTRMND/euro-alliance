import type { CSSProperties } from 'react'
import plane from '@/assets/journey-plane.svg'
import { Img } from '@/components/ui/Img'
import type { HistorySticker } from '@/lib/history-stickers'
import { journeyBand, journeyRows, journeyTurn, stopDelays } from '@/lib/journey'
import { historyStickers } from './history-stickers'
import styles from './HistoryJourney.module.css'
import { JourneyReveal } from './JourneyReveal'

// About › История as a journey (766:627 / 766:738, Trello #45; year tabs before, Trello #40): one
// dotted line winds through the milestones, each a stop with its sticker, its year and the year's
// events, all of them on the page, in an ordered list. From 1024px there are four stops to a row
// and the line turns and comes back on the next row; below it the line runs down the left with
// the text beside it. A paper plane ends the line. Figma draws the line for four milestones as
// one outlined vector; here it's built for the number there are (src/lib/journey.ts), as dots on
// a stroke. A milestone without a sticker is a sand dot on the line. JourneyReveal runs the
// motion, once.

export type JourneyStop = {
  year: string
  events: { title: string; text?: string | null }[]
  sticker: HistorySticker | null
}

// The stickers' tilts and their offsets from the line, as the frames place the four of them.
const tilts = [6, -5, 4, -6]
const wide = [
  [-7, 6],
  [5, -6],
  [-4, 4],
  [6, -7],
]
const narrow = [
  [-5, 4],
  [4, -4],
  [-3, 3],
  [4, -5],
]

/** Between two stops on a phone, stretched to the stop's height: the line sways once each way. */
const segment = (side: 1 | -1) => `M46 0 C${46 + side * 25.8} 32.6 ${46 - side * 25.8} 67.4 46 100`

const Plane = ({ className, style }: { className: string; style?: CSSProperties }) => (
  <span className={className} style={style}>
    <Img src={plane} alt="" unoptimized className={styles.planeImage} />
  </span>
)

export function HistoryJourney({ stops }: { stops: JourneyStop[] }) {
  const rows = journeyRows(stops.length)
  const delays = stopDelays(rows)
  const columns = rows[0] ? rows[0].width / 320 : 1

  return (
    <div className={styles.journey}>
      <JourneyReveal />
      <ol className={styles.stops} style={{ '--columns': columns } as CSSProperties}>
        {rows.flatMap((row, r) =>
          row.stops.map((index, place) => {
            const stop = stops[index]
            const lastOfRow = place === row.stops.length - 1
            const lastRow = r === rows.length - 1
            const vars = {
              '--col': row.reversed ? columns - place : place + 1,
              '--row': r + 1,
              '--reach': `${delays[index]}ms`,
              '--tilt': `${tilts[index % 4]}deg`,
              '--dx': `${stop.sticker ? wide[index % 4][0] : 0}px`,
              '--dy': `${stop.sticker ? wide[index % 4][1] : 0}px`,
              '--dx-narrow': `${stop.sticker ? narrow[index % 4][0] : 0}px`,
              '--dy-narrow': `${stop.sticker ? narrow[index % 4][1] : 0}px`,
            } as CSSProperties
            return (
              <li
                key={stop.year}
                className={[styles.stop, lastRow ? styles.lastRow : ''].filter(Boolean).join(' ')}
                style={vars}
                data-stop=""
              >
                {/* The row's piece of the line, from its first stop (wide screens). */}
                {place === 0 && (
                  <span
                    className={[styles.line, row.reversed ? styles.reversed : '']
                      .filter(Boolean)
                      .join(' ')}
                    style={{ '--line-offset': row.reversed ? columns - 1 : 0 } as CSSProperties}
                    aria-hidden="true"
                  >
                    <span className={styles.lineClip}>
                      <svg
                        viewBox={`0 0 ${row.width} ${journeyBand}`}
                        preserveAspectRatio="none"
                        className={styles.path}
                      >
                        <path d={row.path} />
                      </svg>
                    </span>
                    {row.plane && (
                      <Plane
                        className={styles.plane}
                        style={{ left: `${(row.plane.x / row.width) * 100}%`, top: row.plane.y }}
                      />
                    )}
                  </span>
                )}
                {lastOfRow && !lastRow && (
                  <span
                    className={[styles.turn, row.reversed ? styles.turnLeft : '']
                      .filter(Boolean)
                      .join(' ')}
                    style={
                      {
                        '--turn-from': `${journeyTurn.from}px`,
                        '--turn-to': `${journeyTurn.to}px`,
                      } as CSSProperties
                    }
                    aria-hidden="true"
                  />
                )}

                {/* The line down the left (phones and tablets). */}
                <span className={styles.rail} aria-hidden="true">
                  {index === 0 && (
                    <svg viewBox="0 0 92 78" className={[styles.path, styles.leadIn].join(' ')}>
                      <path d="M76 0 C40.3 7.1 43.3 50.3 46 78" />
                    </svg>
                  )}
                  {index < stops.length - 1 ? (
                    <svg
                      viewBox="0 0 92 100"
                      preserveAspectRatio="none"
                      className={[styles.path, styles.segment].join(' ')}
                    >
                      <path d={segment(index % 2 ? -1 : 1)} />
                    </svg>
                  ) : (
                    <>
                      <svg viewBox="0 0 92 167" className={[styles.path, styles.tail].join(' ')}>
                        <path d="M46 0 C30.3 56 45.7 120.8 80 167" />
                      </svg>
                      <Plane className={styles.railPlane} />
                    </>
                  )}
                </span>

                <span
                  className={[styles.art, stop.sticker ? '' : styles.plain]
                    .filter(Boolean)
                    .join(' ')}
                  aria-hidden="true"
                >
                  {stop.sticker ? (
                    <Img
                      src={historyStickers[stop.sticker]}
                      alt=""
                      sizes="124px"
                      // Below the hero but near enough to load early: after the hero's photo
                      // (the page's LCP element), not beside it.
                      fetchPriority="low"
                      className={styles.sticker}
                    />
                  ) : (
                    <span className={styles.dot} />
                  )}
                </span>

                <p className={styles.year}>{stop.year}</p>
                <div className={styles.events}>
                  {stop.events.map((event, i) => (
                    <div key={i} className={styles.event}>
                      <h3 className={styles.title}>{event.title}</h3>
                      {event.text && <p className={styles.text}>{event.text}</p>}
                    </div>
                  ))}
                </div>
              </li>
            )
          }),
        )}
      </ol>
    </div>
  )
}
