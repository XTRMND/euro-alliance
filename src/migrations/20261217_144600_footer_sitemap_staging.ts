import { MigrateDownArgs, MigrateUpArgs } from '@payloadcms/db-postgres'
import { same, sitemap, storedFooter, write } from './20261217_135000_footer_sitemap'

// The footer as a site map, again (v0.96.2; the user, 18.12.2026: «the footer remap didn't
// happen!»). v0.92.0's migration replaced only a footer that read exactly as seeded, and left any
// other with a line in the log; staging's was left. This one replaces whatever footer is stored
// with the site map: a database made before v0.92.0 is the only kind that has one to replace (a
// new database has none when migrations run, and the base seed then writes the site map). The
// log names the columns it replaced. Down changes nothing: the footer before isn't known.

export async function up({ db, payload }: MigrateUpArgs): Promise<void> {
  const { navigation, columns } = await storedFooter(db)
  if (navigation === null || !columns.length || same(columns, sitemap)) return
  await write(db, navigation, sitemap)
  payload.logger.info(
    `footer_sitemap_staging: the footer is the site map now; it had ${columns
      .map((column) => `«${column.heading}» (${column.links.map((link) => link.label).join(', ')})`)
      .join(', ')}.`,
  )
}

export async function down(_args: MigrateDownArgs): Promise<void> {}
