import { type MigrateDownArgs, type MigrateUpArgs, sql } from '@payloadcms/db-postgres'

// A price's «Етикет» is a choice (v0.95.1, the admin audit of 17.12.2026), no longer a text per
// language. The stored Bulgarian text becomes the choice it names; a text that names none is
// logged and left empty, for the office to pick again. This migration keeps its own reading of
// the texts, so it doesn't follow later changes to src/lib/price-labels.ts. Down writes the
// choice back as the Bulgarian text the site showed.

const names: [string, string][] = [
  ['base', 'базова цена'],
  ['promotion', 'промоция'],
  ['voucherValue', 'стойност на ваучера'],
  ['wholeCourse', 'за целия курс'],
]

const choiceOf = (text: string): string | undefined => {
  const value = text.trim().toLocaleLowerCase('bg')
  if (/промоци/.test(value)) return 'promotion'
  if (/базова\s+цена/.test(value)) return 'base'
  if (/стойност\s+на\s+ваучер/.test(value)) return 'voucherValue'
  if (/за\s+целия\s+курс/.test(value)) return 'wholeCourse'
  return undefined
}

export async function up({ db, payload }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   CREATE TYPE "public"."enum_prices_label" AS ENUM('base', 'promotion', 'voucherValue', 'wholeCourse');
  ALTER TABLE "prices" ADD COLUMN "label" "enum_prices_label";`)

  const { rows } = await db.execute(
    sql`SELECT "_parent_id" AS "id", "label" FROM "prices_locales" WHERE "_locale" = 'bg' AND "label" IS NOT NULL AND "label" <> ''`,
  )
  for (const row of rows as { id: number; label: string }[]) {
    const choice = choiceOf(row.label)
    if (choice) {
      await db.execute(
        sql`UPDATE "prices" SET "label" = ${choice}::"enum_prices_label" WHERE "id" = ${row.id}`,
      )
    } else {
      payload.logger.warn(
        `price_label: price ${row.id}'s «Етикет» «${row.label}» names none of the choices; left empty.`,
      )
    }
  }

  await db.execute(sql`ALTER TABLE "prices_locales" DROP COLUMN "label";`)
}

export async function down({ db }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`ALTER TABLE "prices_locales" ADD COLUMN "label" varchar;`)
  for (const [choice, text] of names) {
    await db.execute(sql`
      UPDATE "prices_locales" SET "label" = ${text}
      FROM "prices"
      WHERE "prices_locales"."_parent_id" = "prices"."id"
        AND "prices_locales"."_locale" = 'bg'
        AND "prices"."label" = ${choice}::"enum_prices_label"`)
  }
  await db.execute(sql`
  ALTER TABLE "prices" DROP COLUMN "label";
  DROP TYPE "public"."enum_prices_label";`)
}
