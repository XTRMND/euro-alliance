import { Img } from '@/components/ui/Img'
import { Flag, type FlagLanguage } from '@/components/visuals/Flag'
import { seatRange } from '@/lib/about'
import type { Media } from '@/payload-types'
import styles from './StandardsBento.module.css'

// About › Стандарти as a bento grid (194:2895 / 210:2588, Trello #40). Four columns in two rows
// from 1280px: [groups, wide] [languages] [centres, navy] / [programmes] [licence] [approach and
// payment, wide]; two columns from 768px; one column on a phone, in the order of importance
// (groups, languages, centres, approach, payment, programmes, licence). Every word in a tile is
// CMS text; the drawings above the text are code: a table with its seats (from the figure
// «6–12»), the flags of the languages taught, the programmes as tags, the licence and ISO scans
// from «Лицензи», the A1–C2 scale and the instalments. A tile without a title or a figure isn't
// shown. The figure tiles (groups, centres) are named by their kicker, the others by their title.

export type StandardsTile = {
  kicker?: string | null
  figure?: string | null
  figureLabel?: string | null
  title?: string | null
  caption?: string | null
}

export type StandardsTiles = {
  groups?: StandardsTile
  languages?: StandardsTile
  centres?: StandardsTile
  programmes?: StandardsTile & { tags?: string[] }
  licence?: StandardsTile
  approach?: StandardsTile
  payment?: StandardsTile
}

type StandardsBentoProps = {
  tiles: StandardsTiles
  /** The languages taught (published language pages), in the site's order. */
  languages: FlagLanguage[]
  /** The licence and the ISO certificate's scans, from «Лицензи». */
  scans: Media[]
  labels: {
    seats: (min: number, max: number) => string
    yourLevel: string
    discounts: string
    instalments: [string, string, string]
  }
}

const shown = (tile?: StandardsTile) => Boolean(tile?.title || tile?.figure)

const levels = ['A1', 'A2', 'B1', 'B2', 'C1', 'C2']

function Text({ tile, className }: { tile: StandardsTile; className?: string }) {
  return (
    <div className={[styles.text, className].filter(Boolean).join(' ')}>
      {tile.title && <h3 className={styles.title}>{tile.title}</h3>}
      {tile.caption && <p className={styles.caption}>{tile.caption}</p>}
    </div>
  )
}

function Figure({ tile }: { tile: StandardsTile }) {
  return (
    <div className={styles.figureBlock}>
      {tile.kicker && <h3 className={styles.kicker}>{tile.kicker}</h3>}
      {tile.figure && <p className={styles.figure}>{tile.figure}</p>}
      {tile.figureLabel && <p className={styles.figureLabel}>{tile.figureLabel}</p>}
    </div>
  )
}

function Seats({ min, max, label }: { min: number; max: number; label: string }) {
  const perRow = Math.ceil(max / 2)
  const seat = (i: number) => (
    <span key={i} className={i < min ? styles.seatTaken : styles.seatOpen} />
  )
  return (
    <div className={styles.seatPlan} aria-hidden="true">
      <div className={styles.seats}>{Array.from({ length: perRow }, (_, i) => seat(i))}</div>
      <div className={styles.table} />
      <div className={styles.seats}>
        {Array.from({ length: max - perRow }, (_, i) => seat(perRow + i))}
      </div>
      <p className={styles.seatLabel}>{label}</p>
    </div>
  )
}

export function StandardsBento({ tiles, languages, scans, labels }: StandardsBentoProps) {
  const { groups, centres, programmes, licence, approach, payment } = tiles
  const seats = seatRange(groups?.figure)
  const tags = (programmes?.tags ?? []).filter(Boolean)

  return (
    <div className={styles.bento}>
      {groups && shown(groups) && (
        <article className={[styles.tile, styles.groups].join(' ')}>
          {seats && <Seats {...seats} label={labels.seats(seats.min, seats.max)} />}
          <div className={styles.groupsCopy}>
            {groups.kicker && <h3 className={styles.kicker}>{groups.kicker}</h3>}
            <div>
              {groups.figure && <p className={styles.figure}>{groups.figure}</p>}
              {groups.figureLabel && <p className={styles.figureLabel}>{groups.figureLabel}</p>}
            </div>
            {groups.caption && <p className={styles.caption}>{groups.caption}</p>}
          </div>
        </article>
      )}

      {tiles.languages && shown(tiles.languages) && (
        <article className={[styles.tile, styles.languages].join(' ')}>
          {languages.length > 0 && (
            <div className={styles.flags} aria-hidden="true">
              {languages.map((language) => (
                <Flag key={language} language={language} className={styles.flag} />
              ))}
            </div>
          )}
          <Text tile={tiles.languages} />
        </article>
      )}

      {centres && shown(centres) && (
        <article className={[styles.tile, styles.centres].join(' ')}>
          <Figure tile={centres} />
          {centres.caption && <p className={styles.caption}>{centres.caption}</p>}
        </article>
      )}

      {programmes && shown(programmes) && (
        <article className={[styles.tile, styles.programmes].join(' ')}>
          {tags.length > 0 && (
            <ul className={styles.tags} aria-hidden="true">
              {tags.map((tag, i) => (
                <li key={i} className={styles.tag}>
                  {tag}
                </li>
              ))}
            </ul>
          )}
          <Text tile={programmes} />
        </article>
      )}

      {licence && shown(licence) && (
        <article className={[styles.tile, styles.licence].join(' ')}>
          {scans.length > 0 && (
            <div className={styles.scans} aria-hidden="true">
              {scans.slice(0, 2).map((scan) => (
                <span key={scan.id} className={styles.scan}>
                  <Img src={scan.url!} alt="" fill sizes="90px" className={styles.scanImage} />
                </span>
              ))}
            </div>
          )}
          <Text tile={licence} className={styles.preLine} />
        </article>
      )}

      {(shown(approach) || shown(payment)) && (
        <div className={[styles.tile, styles.pair].join(' ')}>
          {approach && shown(approach) && (
            <article className={[styles.half, styles.approach].join(' ')}>
              <div className={styles.levels} aria-hidden="true">
                <span className={styles.yourLevel}>{labels.yourLevel}</span>
                {levels.map((level) => (
                  <span key={level} className={level === 'B1' ? styles.levelYours : styles.level}>
                    {level}
                  </span>
                ))}
              </div>
              <Text tile={approach} />
            </article>
          )}
          {payment && shown(payment) && (
            <article className={[styles.half, styles.payment].join(' ')}>
              <div className={styles.instalments} aria-hidden="true">
                <span className={styles.discounts}>{labels.discounts}</span>
                {labels.instalments.map((label, i) => (
                  <span key={i} className={styles.instalment}>
                    <span className={styles.bar} />
                    {label}
                  </span>
                ))}
              </div>
              <Text tile={payment} />
            </article>
          )}
        </div>
      )}
    </div>
  )
}
