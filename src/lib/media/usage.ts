import { sql } from '@payloadcms/db-postgres'
import type { Payload } from 'payload'

// Where a media record is used (the client, 17.12.2026: «като сложа лого на единия проект излиза
// и на съседния същото лого»). A file is uploaded from the field that uses it (docs/admin-redesign.md,
// decision 8), but a duplicated record, or a file picked from the existing ones, shares it: a new
// file put into it then changes every place at once. Every upload field is a foreign key to
// `media`, so the database knows all of them, in arrays and blocks too.

export type MediaUse = {
  /** The collection's or the global's name: «Проект», «Начална страница». */
  label: string
  /** The record's title; a global's label again. */
  title: string
  /** The record in the admin. */
  href: string
}

type Link = { table: string; column: string; target: string }

/** Rows that hold a media id but are no place on the site. */
const noPlace = (table: string) =>
  table === 'media_locales' ||
  table.startsWith('media_tints') ||
  table.startsWith('payload_') ||
  /^_.+_v(_|$)/.test(table) // the versions: an old version isn't on the site

const isParent = (column: string) => column === '_parent_id' || column === 'parent_id'

const snake = (slug: string) =>
  slug
    .replace(/[-\s]/g, '_')
    .replace(/([a-z])([A-Z])/g, '$1_$2')
    .toLowerCase()

async function rows<T>(payload: Payload, query: ReturnType<typeof sql>): Promise<T[]> {
  const db = payload.db as unknown as {
    drizzle: { execute: (q: unknown) => Promise<{ rows: T[] }> }
  }
  return (await db.drizzle.execute(query)).rows
}

async function links(payload: Payload): Promise<Link[]> {
  return rows<Link>(
    payload,
    sql`select c.conrelid::regclass::text as "table", a.attname as "column",
          c.confrelid::regclass::text as "target"
        from pg_constraint c
        join pg_attribute a on a.attrelid = c.conrelid and a.attnum = c.conkey[1]
        where c.contype = 'f' and array_length(c.conkey, 1) = 1`,
  )
}

/** The records that use the media record `id`, one entry per record. */
export async function mediaUsage(payload: Payload, id: number | string): Promise<MediaUse[]> {
  const all = await links(payload)
  const parentOf = new Map(all.filter((l) => isParent(l.column)).map((l) => [l.table, l]))
  const roots = new Map<string, Set<string>>()

  for (const link of all) {
    if (link.target !== 'media' || isParent(link.column) || noPlace(link.table)) continue
    let table = link.table
    let parent = parentOf.get(table)
    let ids = (
      await rows<{ id: string }>(
        payload,
        sql`select ${sql.identifier(parent?.column ?? 'id')}::text as id from ${sql.identifier(table)}
            where ${sql.identifier(link.column)} = ${id}`,
      )
    ).map((row) => row.id)
    // Up from an array's or a block's row to the record it belongs to.
    while (ids.length && parent) {
      table = parent.target
      parent = parentOf.get(table)
      if (parent)
        ids = (
          await rows<{ id: string }>(
            payload,
            sql`select ${sql.identifier(parent.column)}::text as id from ${sql.identifier(table)}
                where id::text in (${sql.join(
                  ids.map((one) => sql`${one}`),
                  sql`, `,
                )})`,
          )
        ).map((row) => row.id)
    }
    if (!ids.length) continue
    const seen = roots.get(table) ?? new Set<string>()
    for (const one of ids) seen.add(one)
    roots.set(table, seen)
  }

  const admin = payload.config.routes.admin
  const uses: MediaUse[] = []
  for (const [table, ids] of roots) {
    const collection = payload.config.collections.find((c) => (c.dbName ?? snake(c.slug)) === table)
    if (collection) {
      const titleField = collection.admin?.useAsTitle ?? 'id'
      const label = labelOf(collection.labels?.singular, collection.slug)
      const { docs } = await payload.find({
        collection: collection.slug as never,
        where: { id: { in: [...ids] } },
        depth: 0,
        limit: ids.size,
        pagination: false,
        draft: true,
        overrideAccess: true,
      })
      for (const doc of docs as Record<string, unknown>[]) {
        const title = doc[titleField]
        uses.push({
          label,
          title: typeof title === 'string' && title ? title : `#${doc.id}`,
          href: `${admin}/collections/${collection.slug}/${doc.id}`,
        })
      }
      continue
    }
    const global = payload.config.globals.find((g) => (g.dbName ?? snake(g.slug)) === table)
    if (global) {
      const label = labelOf(global.label, global.slug)
      uses.push({ label, title: label, href: `${admin}/globals/${global.slug}` })
    }
  }
  return uses.sort(
    (a, b) => a.label.localeCompare(b.label, 'bg') || a.title.localeCompare(b.title, 'bg'),
  )
}

function labelOf(label: unknown, slug: string): string {
  if (typeof label === 'string') return label
  if (label && typeof label === 'object') {
    const byLocale = label as Record<string, unknown>
    const bg = byLocale.bg ?? Object.values(byLocale)[0]
    if (typeof bg === 'string') return bg
  }
  return slug
}

/** «Проект «GreenHost»» */
export const placeName = (use: MediaUse) =>
  use.title === use.label ? `«${use.label}»` : `${use.label} «${use.title}»`
