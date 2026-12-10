import { type MigrateDownArgs, type MigrateUpArgs, sql } from '@payloadcms/db-postgres'

// «Обучение с ваучери»: «Как да кандидатствате за безплатен ваучер» becomes the island of
// «Компютърно обучение» (Trello #60, Figma 915:6486), in the old site's words.
//
// No schema change. The data, for a database seeded before this version: on the vouchers
// programme, in its published row and in every version, the «Стъпки» section takes the window
// layout, the lead, the «Внимание!» note, the button to the Employment Agency and the old site's
// five steps in place of our three and the note under them, but only while it still reads as
// seeded (its heading, the callout's heading, text and button, the note, 3 steps): a section
// edited in the admin is left alone, and is then changed by hand. Its anchor stays, so the hero's
// «Как да кандидатствате» still leads to it. SQL only (docs/git-workflow.md).
export async function up({ db }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   DO $$
   DECLARE
     p record; v record; sid text; item text; item_v int; n int;
     steps text[] := ARRAY[
       'На страницата на Агенцията натиснете на „Заяви ваучер за обучение тук!“',
       'Следвайте указанията във формуляра за кандидатстване',
       'За доставчик на обучение изберете ЕВРО-АЛИАНС ООД',
       'Попълнете изискуемите полета и подайте електронно заявлението',
       'В срока определен от Агенция по заетостта ще получите одобрение или отказ за издаването на ваучер.'];
   BEGIN
    FOR p IN SELECT "id" FROM "programs" WHERE "type" = 'vouchers' LOOP
      sid := NULL;
      SELECT b."id"::text INTO sid
        FROM "programs_blocks_steps" b
        JOIN "programs_blocks_steps_locales" l ON l."_parent_id" = b."id" AND l."_locale" = 'bg'
       WHERE b."_parent_id" = p."id" AND b."_path" = 'sections'
         AND b."layout" = 'list' AND b."callout_cta_destination" = 'voucherInquiry'
         AND l."heading" = 'Как да кандидатствате за безплатен ваучер'
         AND l."callout_heading" = 'Преди да кандидатствате, първо се свържете с нас'
         AND l."callout_text" = 'за да съгласуваме вашето обучение: 0886 601 108, office@euro-alliance.net'
         AND l."callout_cta_label" = 'Свържете се'
         AND l."note" = 'В срока, определен от Агенцията по заетостта, ще получите одобрение или отказ за издаването на ваучер.'
         AND (SELECT count(*) FROM "programs_blocks_steps_items" i WHERE i."_parent_id" = b."id") = 3
       LIMIT 1;
      IF sid IS NOT NULL THEN
        UPDATE "programs_blocks_steps" SET "layout" = 'window', "callout_cta_destination" = NULL,
               "callout_cta_url" = 'https://www.az.government.bg/bg/'
         WHERE "id"::text = sid;
        UPDATE "programs_blocks_steps_locales" SET "highlight" = 'безплатен ваучер',
               "lead" = 'ЕВРО-АЛИАНС ООД има сключено споразумение с Агенция по заетостта за обучения с ваучери.',
               "callout_heading" = 'Внимание!',
               "callout_text" = 'Преди да кандидатствате първо се свържете с ЕВРО-АЛИАНС ООД за съгласуване на вашето обучение! Тел.: 0886 601 108, e-mail: office@euro-alliance.net',
               "callout_cta_label" = 'Обучение с ваучери', "note" = NULL
         WHERE "_parent_id"::text = sid AND "_locale" = 'bg';
        DELETE FROM "programs_blocks_steps_items" WHERE "_parent_id"::text = sid;
        FOR n IN 1..array_length(steps, 1) LOOP
          item := substr(md5('v0.63.1 step ' || n || ' of programme ' || p."id"), 1, 24);
          INSERT INTO "programs_blocks_steps_items" ("_order", "_parent_id", "id") VALUES (n, sid, item);
          INSERT INTO "programs_blocks_steps_items_locales" ("title", "_locale", "_parent_id") VALUES (steps[n], 'bg', item);
        END LOOP;
      END IF;
      FOR v IN SELECT "id" FROM "_programs_v" WHERE "parent_id" = p."id" LOOP
        sid := NULL;
        SELECT b."id"::text INTO sid
          FROM "_programs_v_blocks_steps" b
          JOIN "_programs_v_blocks_steps_locales" l ON l."_parent_id" = b."id" AND l."_locale" = 'bg'
         WHERE b."_parent_id" = v."id" AND b."_path" = 'version.sections'
           AND b."layout" = 'list' AND b."callout_cta_destination" = 'voucherInquiry'
           AND l."heading" = 'Как да кандидатствате за безплатен ваучер'
           AND l."callout_heading" = 'Преди да кандидатствате, първо се свържете с нас'
           AND l."callout_text" = 'за да съгласуваме вашето обучение: 0886 601 108, office@euro-alliance.net'
           AND l."callout_cta_label" = 'Свържете се'
           AND l."note" = 'В срока, определен от Агенцията по заетостта, ще получите одобрение или отказ за издаването на ваучер.'
           AND (SELECT count(*) FROM "_programs_v_blocks_steps_items" i WHERE i."_parent_id" = b."id") = 3
         LIMIT 1;
        IF sid IS NOT NULL THEN
          UPDATE "_programs_v_blocks_steps" SET "layout" = 'window', "callout_cta_destination" = NULL,
                 "callout_cta_url" = 'https://www.az.government.bg/bg/'
           WHERE "id"::text = sid;
          UPDATE "_programs_v_blocks_steps_locales" SET "highlight" = 'безплатен ваучер',
                 "lead" = 'ЕВРО-АЛИАНС ООД има сключено споразумение с Агенция по заетостта за обучения с ваучери.',
                 "callout_heading" = 'Внимание!',
                 "callout_text" = 'Преди да кандидатствате първо се свържете с ЕВРО-АЛИАНС ООД за съгласуване на вашето обучение! Тел.: 0886 601 108, e-mail: office@euro-alliance.net',
                 "callout_cta_label" = 'Обучение с ваучери', "note" = NULL
           WHERE "_parent_id"::text = sid AND "_locale" = 'bg';
          DELETE FROM "_programs_v_blocks_steps_items" WHERE "_parent_id"::text = sid;
          FOR n IN 1..array_length(steps, 1) LOOP
            item := substr(md5('v0.63.1 step ' || n || ' of programme ' || p."id"), 1, 24);
            INSERT INTO "_programs_v_blocks_steps_items" ("_order", "_parent_id", "_uuid") VALUES (n, sid::int, item) RETURNING "id" INTO item_v;
            INSERT INTO "_programs_v_blocks_steps_items_locales" ("title", "_locale", "_parent_id") VALUES (steps[n], 'bg', item_v);
          END LOOP;
        END IF;
      END LOOP;
    END LOOP;
   END $$;`)
}

// The old three steps aren't brought back.
export async function down(_: MigrateDownArgs): Promise<void> {}
