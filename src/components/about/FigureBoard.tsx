import type { CSSProperties } from 'react'
import { figureText, longestPart } from '@/components/patterns/FigureCard'
import { RevealOnScroll } from '@/components/visuals/RevealOnScroll'
import { boardTiles } from '@/lib/figure-board'
import styles from './FigureBoard.module.css'

// About › «ЕВРО-АЛИАНС в цифри» as a pinboard (750:486 / 750:878, Trello #42 v3; a grid of white
// Figure cards before): every figure is a paper object, a little askew, with a soft navy shadow.
// The first figure is the hero, a large navy tile; the others are, by their place, a ticket with
// a stub, a sticky note, a small navy tile, a ruled index card, a polaroid and a bubble sticker
// (src/lib/figure-board.ts). Value and caption are text from the CMS; tapes, pins, rings, rules,
// notches, the barcode and the halftone are decoration. A value never leaves its object: it's set
// at the frame's size where its longest unbreakable part fits, and smaller where it doesn't. The
// tiles drop onto the board once, one after another, as it comes into view (docs/motion.md § 15).

type FigureBoardProps = { figures: { figure: string; label: string }[] }

export function FigureBoard({ figures }: FigureBoardProps) {
  const values = figures.map((item) => figureText(item.figure))
  const tiles = boardTiles(values.map((value) => [...value].length))
  return (
    <div className={styles.frame}>
      <RevealOnScroll />
      <ul className={styles.board}>
        {figures.map((item, i) => {
          const tile = tiles[i]
          const vars = {
            '--column': `${tile.column} / span ${tile.span}`,
            '--row': `${tile.row} / span ${tile.rows}`,
            '--order': tile.order,
            // Its turn to drop onto the board: the list's order, which is the reading order.
            '--turn': i,
            // The hero's value may wrap between words; the others stay on one line.
            '--chars': tile.kind === 'hero' ? longestPart(values[i]) : [...values[i]].length,
          } as CSSProperties
          return (
            <li
              key={i}
              className={[
                styles.tile,
                styles[tile.kind],
                tile.wide ? styles.wide : '',
                tile.rows === 2 ? styles.tall : '',
              ]
                .filter(Boolean)
                .join(' ')}
              style={vars}
            >
              <div className={styles.object}>
                <span className={styles.decor} aria-hidden="true" />
                {tile.kind === 'ticket' ? (
                  <>
                    <p className={styles.value}>{values[i]}</p>
                    <div className={styles.stub}>
                      <p className={styles.caption}>{item.label}</p>
                      <span className={styles.barcode} aria-hidden="true" />
                    </div>
                  </>
                ) : tile.kind === 'polaroid' ? (
                  <>
                    <div className={styles.panel}>
                      <p className={styles.value}>{values[i]}</p>
                    </div>
                    <p className={styles.caption}>{item.label}</p>
                  </>
                ) : tile.kind === 'bubble' ? (
                  <>
                    <p className={styles.circle}>
                      <span className={styles.value}>{values[i]}</span>
                    </p>
                    <p className={styles.caption}>{item.label}</p>
                  </>
                ) : (
                  <>
                    <p className={styles.value}>{values[i]}</p>
                    <p className={styles.caption}>{item.label}</p>
                  </>
                )}
              </div>
            </li>
          )
        })}
      </ul>
    </div>
  )
}
