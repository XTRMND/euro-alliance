import { type MigrateDownArgs, type MigrateUpArgs, sql } from '@payloadcms/db-postgres'

// «Първи думи» on the language pages that had an empty notebook (v0.100.0; the user, 22.12.2026:
// «yeah, do 1»): Figma's three English phrases («Hello! · How are you? · Nice to meet you.», with
// «Здравей! · Как си? · Приятно ми е.») in German, French, Spanish, Italian and Russian, the third
// underlined, as on the English and Bulgarian pages.
//
// No schema change. A programme of that language, in its published row and in each of its
// versions, gets the title, the underline and the phrases only while that notebook is empty (no
// phrase and no title): a notebook filled in the admin is left alone. SQL only
// (docs/git-workflow.md).

const translations = ['Здравей!', 'Как си?', 'Приятно ми е.']

// French puts a no-break space before «!» and «?».
export const firstPhrases: Record<string, string[]> = {
  german: ['Hallo!', 'Wie geht’s?', 'Freut mich.'],
  french: ['Bonjour !', 'Comment ça va ?', 'Enchanté(e).'],
  spanish: ['¡Hola!', '¿Cómo estás?', 'Mucho gusto.'],
  italian: ['Ciao!', 'Come stai?', 'Piacere.'],
  russian: ['Привет!', 'Как дела?', 'Приятно познакомиться.'],
}

const ids = (result: { rows: unknown[] }) => (result.rows as { id: number }[]).map((row) => row.id)
const item = (n: number, program: number) => sql`substr(md5(${`v0.100.0 phrase ${n} of programme ${program}`}), 1, 24)`

export async function up({ db }: MigrateUpArgs): Promise<void> {
  for (const [language, phrases] of Object.entries(firstPhrases)) {
    const programs = ids(
      await db.execute(
        sql`SELECT "id" FROM "programs" WHERE "type" = 'language' AND "language" = ${language}`,
      ),
    )
    for (const program of programs) {
      const empty = ids(
        await db.execute(sql`
         SELECT p."id" FROM "programs" p
          WHERE p."id" = ${program}
            AND NOT EXISTS (SELECT 1 FROM "programs_notebook_phrases" WHERE "_parent_id" = p."id")
            AND NOT EXISTS (SELECT 1 FROM "programs_locales" WHERE "_parent_id" = p."id"
                              AND coalesce("notebook_title", '') <> '')`),
      )
      if (empty.length) {
        await db.execute(sql`UPDATE "programs" SET "notebook_highlight" = 3 WHERE "id" = ${program}`)
        await db.execute(sql`
         INSERT INTO "programs_locales" ("notebook_title", "_locale", "_parent_id")
         VALUES ('Първи думи', 'bg', ${program})
         ON CONFLICT ("_locale", "_parent_id") DO UPDATE SET "notebook_title" = 'Първи думи'`)
        for (const [index, phrase] of phrases.entries()) {
          await db.execute(sql`
           INSERT INTO "programs_notebook_phrases" ("_order", "_parent_id", "id", "phrase")
           VALUES (${index + 1}, ${program}, ${item(index + 1, program)}, ${phrase})`)
          await db.execute(sql`
           INSERT INTO "programs_notebook_phrases_locales" ("translation", "_locale", "_parent_id")
           VALUES (${translations[index]}, 'bg', ${item(index + 1, program)})`)
        }
      }
      const versions = ids(
        await db.execute(sql`
         SELECT v."id" FROM "_programs_v" v
          WHERE v."parent_id" = ${program}
            AND NOT EXISTS (SELECT 1 FROM "_programs_v_version_notebook_phrases" WHERE "_parent_id" = v."id")
            AND NOT EXISTS (SELECT 1 FROM "_programs_v_locales" WHERE "_parent_id" = v."id"
                              AND coalesce("version_notebook_title", '') <> '')`),
      )
      for (const version of versions) {
        await db.execute(
          sql`UPDATE "_programs_v" SET "version_notebook_highlight" = 3 WHERE "id" = ${version}`,
        )
        await db.execute(sql`
         INSERT INTO "_programs_v_locales" ("version_notebook_title", "_locale", "_parent_id")
         VALUES ('Първи думи', 'bg', ${version})
         ON CONFLICT ("_locale", "_parent_id") DO UPDATE SET "version_notebook_title" = 'Първи думи'`)
        for (const [index, phrase] of phrases.entries()) {
          const row = ids(
            await db.execute(sql`
             INSERT INTO "_programs_v_version_notebook_phrases" ("_order", "_parent_id", "_uuid", "phrase")
             VALUES (${index + 1}, ${version}, ${item(index + 1, program)}, ${phrase})
             RETURNING "id"`),
          )[0]
          await db.execute(sql`
           INSERT INTO "_programs_v_version_notebook_phrases_locales" ("translation", "_locale", "_parent_id")
           VALUES (${translations[index]}, 'bg', ${row})`)
        }
      }
    }
  }
}

// Only the phrases this migration wrote, while they still read as written; then the title and the
// underline of a notebook left without phrases.
export async function down({ db }: MigrateDownArgs): Promise<void> {
  for (const [language, phrases] of Object.entries(firstPhrases)) {
    const programs = sql`SELECT "id" FROM "programs" WHERE "type" = 'language' AND "language" = ${language}`
    for (const [index, phrase] of phrases.entries()) {
      const n = index + 1
      await db.execute(sql`
       DELETE FROM "programs_notebook_phrases"
        WHERE "phrase" = ${phrase} AND "_parent_id" IN (${programs})
          AND "id" = substr(md5('v0.100.0 phrase ' || ${n}::int || ' of programme ' || "_parent_id"), 1, 24)`)
      await db.execute(sql`
       DELETE FROM "_programs_v_version_notebook_phrases" t USING "_programs_v" v
        WHERE t."_parent_id" = v."id" AND t."phrase" = ${phrase} AND v."parent_id" IN (${programs})
          AND t."_uuid" = substr(md5('v0.100.0 phrase ' || ${n}::int || ' of programme ' || v."parent_id"), 1, 24)`)
    }
    await db.execute(sql`
     UPDATE "programs" p SET "notebook_highlight" = NULL
      WHERE p."id" IN (${programs})
        AND NOT EXISTS (SELECT 1 FROM "programs_notebook_phrases" WHERE "_parent_id" = p."id")`)
    await db.execute(sql`
     UPDATE "programs_locales" l SET "notebook_title" = NULL
      WHERE l."_parent_id" IN (${programs}) AND l."notebook_title" = 'Първи думи'
        AND NOT EXISTS (SELECT 1 FROM "programs_notebook_phrases" WHERE "_parent_id" = l."_parent_id")`)
    await db.execute(sql`
     UPDATE "_programs_v" v SET "version_notebook_highlight" = NULL
      WHERE v."parent_id" IN (${programs})
        AND NOT EXISTS (SELECT 1 FROM "_programs_v_version_notebook_phrases" WHERE "_parent_id" = v."id")`)
    await db.execute(sql`
     UPDATE "_programs_v_locales" l SET "version_notebook_title" = NULL
      FROM "_programs_v" v
      WHERE l."_parent_id" = v."id" AND v."parent_id" IN (${programs})
        AND l."version_notebook_title" = 'Първи думи'
        AND NOT EXISTS (SELECT 1 FROM "_programs_v_version_notebook_phrases" WHERE "_parent_id" = v."id")`)
  }
}
