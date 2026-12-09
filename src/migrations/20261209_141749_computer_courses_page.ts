import { type MigrateDownArgs, type MigrateUpArgs, sql } from '@payloadcms/db-postgres'

// «Компютърно обучение» on the profession page's layout, in the old site's words (Trello #51,
// Figma 258:3937 / 262:3673).
//
// The schema: «Текст под заглавието» of a programme's courses (`upcoming.lead`), «Изглед» on a
// «Стъпки» section (a list, or the navy voucher band) and on a «Текст» section (text, or the
// notebook sheet), and the new «Стикери» section (the sticker shelf).
//
// The data, for a database seeded before this version (the seed only fills an empty one). On the
// computer programme, in its published row and in every version of it: the hero's heading, its
// highlight and its lead, each only while it still reads as seeded; the courses' lead, while
// empty; and the two seeded sections, «Програми по информационни технологии» (index cards) and
// «Как протичат курсовете» (features, with its callout), replaced in their place by the notebook,
// the voucher band and the sticker shelf, but only while both still read as seeded (their
// headings, the lead, the callout, 8 rows and 3 cards): a page edited in the admin keeps its
// sections, and is then changed by hand. The two DigComp courses take the old vouchers page's
// titles and level names («… съгласно DigComp») and its programme's name, each while it still
// holds the imported value; their addresses stay. Every text is euro-alliance.net's (the card).
// SQL only (docs/git-workflow.md).
export async function up({ db }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   CREATE TYPE "public"."enum_programs_blocks_steps_layout" AS ENUM('list', 'band');
  CREATE TYPE "public"."enum_programs_blocks_rich_text_layout" AS ENUM('text', 'notebook');
  CREATE TYPE "public"."enum_programs_blocks_stickers_items_sticker" AS ENUM('english', 'german', 'french', 'italian', 'spanish', 'russian', 'bulgarian', 'exam-prep', 'exams', 'student', 'teaching', 'professional', 'corporate', 'computer', 'farming', 'translation', 'accounting', 'customs', 'banking', 'management', 'small-business', 'office', 'sales', 'marketing', 'business-it', 'security', 'hotel', 'cooking', 'catering', 'tour-guide', 'travel', 'animation', 'plant-protection', 'floristry', 'real-estate', 'hardware-and-networks', 'word-processing', 'spreadsheets', 'presentations', 'internet-and-email', 'databases', 'web-and-graphic-design', 'specialised-software');
  CREATE TYPE "public"."enum__programs_v_blocks_steps_layout" AS ENUM('list', 'band');
  CREATE TYPE "public"."enum__programs_v_blocks_rich_text_layout" AS ENUM('text', 'notebook');
  CREATE TYPE "public"."enum__programs_v_blocks_stickers_items_sticker" AS ENUM('english', 'german', 'french', 'italian', 'spanish', 'russian', 'bulgarian', 'exam-prep', 'exams', 'student', 'teaching', 'professional', 'corporate', 'computer', 'farming', 'translation', 'accounting', 'customs', 'banking', 'management', 'small-business', 'office', 'sales', 'marketing', 'business-it', 'security', 'hotel', 'cooking', 'catering', 'tour-guide', 'travel', 'animation', 'plant-protection', 'floristry', 'real-estate', 'hardware-and-networks', 'word-processing', 'spreadsheets', 'presentations', 'internet-and-email', 'databases', 'web-and-graphic-design', 'specialised-software');
  CREATE TABLE "programs_blocks_stickers_items" (
  	"_order" integer NOT NULL,
  	"_parent_id" varchar NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"sticker" "enum_programs_blocks_stickers_items_sticker"
  );
  
  CREATE TABLE "programs_blocks_stickers_items_locales" (
  	"title" varchar,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" varchar NOT NULL
  );
  
  CREATE TABLE "programs_blocks_stickers" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"_path" text NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"anchor" varchar,
  	"block_name" varchar
  );
  
  CREATE TABLE "programs_blocks_stickers_locales" (
  	"heading" varchar,
  	"highlight" varchar,
  	"lead" varchar,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" varchar NOT NULL
  );
  
  CREATE TABLE "_programs_v_blocks_stickers_items" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" serial PRIMARY KEY NOT NULL,
  	"sticker" "enum__programs_v_blocks_stickers_items_sticker",
  	"_uuid" varchar
  );
  
  CREATE TABLE "_programs_v_blocks_stickers_items_locales" (
  	"title" varchar,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" integer NOT NULL
  );
  
  CREATE TABLE "_programs_v_blocks_stickers" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"_path" text NOT NULL,
  	"id" serial PRIMARY KEY NOT NULL,
  	"anchor" varchar,
  	"_uuid" varchar,
  	"block_name" varchar
  );
  
  CREATE TABLE "_programs_v_blocks_stickers_locales" (
  	"heading" varchar,
  	"highlight" varchar,
  	"lead" varchar,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" integer NOT NULL
  );
  
  ALTER TABLE "programs_blocks_steps" ADD COLUMN "layout" "enum_programs_blocks_steps_layout" DEFAULT 'list';
  ALTER TABLE "programs_blocks_rich_text" ADD COLUMN "layout" "enum_programs_blocks_rich_text_layout" DEFAULT 'text';
  ALTER TABLE "programs_locales" ADD COLUMN "upcoming_lead" varchar;
  ALTER TABLE "_programs_v_blocks_steps" ADD COLUMN "layout" "enum__programs_v_blocks_steps_layout" DEFAULT 'list';
  ALTER TABLE "_programs_v_blocks_rich_text" ADD COLUMN "layout" "enum__programs_v_blocks_rich_text_layout" DEFAULT 'text';
  ALTER TABLE "_programs_v_locales" ADD COLUMN "version_upcoming_lead" varchar;
  ALTER TABLE "programs_blocks_stickers_items" ADD CONSTRAINT "programs_blocks_stickers_items_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."programs_blocks_stickers"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "programs_blocks_stickers_items_locales" ADD CONSTRAINT "programs_blocks_stickers_items_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."programs_blocks_stickers_items"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "programs_blocks_stickers" ADD CONSTRAINT "programs_blocks_stickers_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."programs"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "programs_blocks_stickers_locales" ADD CONSTRAINT "programs_blocks_stickers_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."programs_blocks_stickers"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_programs_v_blocks_stickers_items" ADD CONSTRAINT "_programs_v_blocks_stickers_items_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_programs_v_blocks_stickers"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_programs_v_blocks_stickers_items_locales" ADD CONSTRAINT "_programs_v_blocks_stickers_items_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_programs_v_blocks_stickers_items"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_programs_v_blocks_stickers" ADD CONSTRAINT "_programs_v_blocks_stickers_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_programs_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_programs_v_blocks_stickers_locales" ADD CONSTRAINT "_programs_v_blocks_stickers_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_programs_v_blocks_stickers"("id") ON DELETE cascade ON UPDATE no action;
  CREATE INDEX "programs_blocks_stickers_items_order_idx" ON "programs_blocks_stickers_items" USING btree ("_order");
  CREATE INDEX "programs_blocks_stickers_items_parent_id_idx" ON "programs_blocks_stickers_items" USING btree ("_parent_id");
  CREATE UNIQUE INDEX "programs_blocks_stickers_items_locales_locale_parent_id_uniq" ON "programs_blocks_stickers_items_locales" USING btree ("_locale","_parent_id");
  CREATE INDEX "programs_blocks_stickers_items_locales_parent_id_idx" ON "programs_blocks_stickers_items_locales" USING btree ("_parent_id");
  CREATE INDEX "programs_blocks_stickers_order_idx" ON "programs_blocks_stickers" USING btree ("_order");
  CREATE INDEX "programs_blocks_stickers_parent_id_idx" ON "programs_blocks_stickers" USING btree ("_parent_id");
  CREATE INDEX "programs_blocks_stickers_path_idx" ON "programs_blocks_stickers" USING btree ("_path");
  CREATE UNIQUE INDEX "programs_blocks_stickers_locales_locale_parent_id_unique" ON "programs_blocks_stickers_locales" USING btree ("_locale","_parent_id");
  CREATE INDEX "programs_blocks_stickers_locales_parent_id_idx" ON "programs_blocks_stickers_locales" USING btree ("_parent_id");
  CREATE INDEX "_programs_v_blocks_stickers_items_order_idx" ON "_programs_v_blocks_stickers_items" USING btree ("_order");
  CREATE INDEX "_programs_v_blocks_stickers_items_parent_id_idx" ON "_programs_v_blocks_stickers_items" USING btree ("_parent_id");
  CREATE UNIQUE INDEX "_programs_v_blocks_stickers_items_locales_locale_parent_id_u" ON "_programs_v_blocks_stickers_items_locales" USING btree ("_locale","_parent_id");
  CREATE INDEX "_programs_v_blocks_stickers_items_locales_parent_id_idx" ON "_programs_v_blocks_stickers_items_locales" USING btree ("_parent_id");
  CREATE INDEX "_programs_v_blocks_stickers_order_idx" ON "_programs_v_blocks_stickers" USING btree ("_order");
  CREATE INDEX "_programs_v_blocks_stickers_parent_id_idx" ON "_programs_v_blocks_stickers" USING btree ("_parent_id");
  CREATE INDEX "_programs_v_blocks_stickers_path_idx" ON "_programs_v_blocks_stickers" USING btree ("_path");
  CREATE UNIQUE INDEX "_programs_v_blocks_stickers_locales_locale_parent_id_unique" ON "_programs_v_blocks_stickers_locales" USING btree ("_locale","_parent_id");
  CREATE INDEX "_programs_v_blocks_stickers_locales_parent_id_idx" ON "_programs_v_blocks_stickers_locales" USING btree ("_parent_id");`)
  await db.execute(sql`
   DO $$
   DECLARE
     p record; v record; tbl text;
     ic_id text; ft_id text; ic_o int; ft_o int; lo int; hi int; n int;
     nb text; st text; sh text; item text;
     nb_v int; st_v int; sh_v int; item_v int;
     body jsonb := '{"root": {"type": "root", "format": "", "indent": 0, "version": 1, "direction": "ltr", "children": [{"type": "heading", "tag": "h2", "format": "", "indent": 0, "version": 1, "direction": "ltr", "children": [{"type": "text", "text": "Компютърно обучение", "format": 0, "style": "", "mode": "normal", "detail": 0, "version": 1}]}, {"type": "paragraph", "format": "", "indent": 0, "version": 1, "direction": "ltr", "textFormat": 0, "children": [{"type": "text", "text": "Курсове от малки групи с индивидуална компютърна техника за всеки в съвременно оборудвани кабинети.", "format": 0, "style": "", "mode": "normal", "detail": 0, "version": 1}]}, {"type": "list", "format": "", "indent": 0, "version": 1, "direction": "ltr", "listType": "bullet", "tag": "ul", "start": 1, "children": [{"type": "listitem", "format": "", "indent": 0, "version": 1, "direction": "ltr", "value": 1, "children": [{"type": "text", "text": "Групите в присъствената и смесена форма са с 8 до 12 лица.", "format": 0, "style": "", "mode": "normal", "detail": 0, "version": 1}]}, {"type": "listitem", "format": "", "indent": 0, "version": 1, "direction": "ltr", "value": 2, "children": [{"type": "text", "text": "Дистанционни компютърни обучения с Google Classroom.", "format": 0, "style": "", "mode": "normal", "detail": 0, "version": 1}]}]}, {"type": "paragraph", "format": "", "indent": 0, "version": 1, "direction": "ltr", "textFormat": 0, "children": [{"type": "text", "text": "Преподаватели с дългогодишен опит в обучението и с необходимата професионална квалификация и сертификати.", "format": 0, "style": "", "mode": "normal", "detail": 0, "version": 1}]}, {"type": "quote", "format": "", "indent": 0, "version": 1, "direction": "ltr", "children": [{"type": "text", "text": "компютърна техника за всеки", "format": 0, "style": "", "mode": "normal", "detail": 0, "version": 1}]}]}}'::jsonb;
     steps text[] := ARRAY[
       'На страницата на Агенцията натиснете на „Заяви ваучер за обучение тук!“',
       'Следвайте указанията във формуляра за кандидатстване',
       'За доставчик на обучение изберете ЕВРО-АЛИАНС ООД',
       'Попълнете изискуемите полета и подайте електронно заявлението',
       'В срока определен от Агенция по заетостта ще получите одобрение или отказ за издаването на ваучер.'];
     names text[] := ARRAY['Компютри, периферия и мрежи', 'Текстообработка', 'Електронни таблици', 'Презентации',
       'Интернет и e-mail клиенти', 'Бази данни', 'Web и графичен дизайн', 'Специализиран софтуер'];
     topics text[] := ARRAY['hardware-and-networks', 'word-processing', 'spreadsheets', 'presentations',
       'internet-and-email', 'databases', 'web-and-graphic-design', 'specialised-software'];
   BEGIN
    FOR p IN SELECT "id" FROM "programs" WHERE "type" = 'computer' LOOP
      -- A section keeps its id in the published row and in every version of it.
      nb := substr(md5('v0.61.0 notebook of programme ' || p."id"), 1, 24);
      st := substr(md5('v0.61.0 voucher band of programme ' || p."id"), 1, 24);
      sh := substr(md5('v0.61.0 sticker shelf of programme ' || p."id"), 1, 24);

      UPDATE "programs_locales" SET "hero_heading" = 'Компютърно обучение за възрастни', "hero_highlight" = 'за възрастни'
       WHERE "_parent_id" = p."id" AND "_locale" = 'bg'
         AND "hero_heading" = 'Компютърно обучение' AND "hero_highlight" = 'обучение';
      UPDATE "programs_locales" SET "hero_lead" = 'Професионални компютърни курсове и индивидуално обучение'
       WHERE "_parent_id" = p."id" AND "_locale" = 'bg' AND "hero_lead" = 'Професионални компютърни курсове и индивидуално обучение за възрастни: офис програми, интернет, уеб и графичен дизайн и специализиран софтуер.';
      UPDATE "programs_locales" SET "upcoming_lead" = 'Обучение с ваучери по програма на Агенция по заетостта.'
       WHERE "_parent_id" = p."id" AND "_locale" = 'bg'
         AND ("upcoming_lead" IS NULL OR "upcoming_lead" = '');

      ic_id := NULL; ft_id := NULL;
      SELECT b."id"::text, b."_order" INTO ic_id, ic_o
        FROM "programs_blocks_index_cards" b
        JOIN "programs_blocks_index_cards_locales" l ON l."_parent_id" = b."id" AND l."_locale" = 'bg'
       WHERE b."_parent_id" = p."id" AND b."_path" = 'sections'
         AND l."heading" = 'Програми по информационни технологии'
         AND l."lead" = 'Курсовете включват широко използвани програмни продукти за офис работа, графична обработка, работа в интернет и специализирани програми.'
         AND (SELECT count(*) FROM "programs_blocks_index_cards_cards_rows" r
                JOIN "programs_blocks_index_cards_cards" c ON c."id" = r."_parent_id"
               WHERE c."_parent_id" = b."id") = 8
       LIMIT 1;
      SELECT b."id"::text, b."_order" INTO ft_id, ft_o
        FROM "programs_blocks_features" b
        JOIN "programs_blocks_features_locales" l ON l."_parent_id" = b."id" AND l."_locale" = 'bg'
       WHERE b."_parent_id" = p."id" AND b."_path" = 'sections'
         AND l."heading" = 'Как протичат курсовете' AND l."callout_heading" = 'Безплатно с ваучер'
         AND (SELECT count(*) FROM "programs_blocks_features_items" i WHERE i."_parent_id" = b."id") = 3
       LIMIT 1;
      IF ic_id IS NOT NULL AND ft_id IS NOT NULL THEN
        lo := least(ic_o, ft_o); hi := greatest(ic_o, ft_o);
        DELETE FROM "programs_blocks_index_cards" WHERE "id"::text = ic_id;
        DELETE FROM "programs_blocks_features" WHERE "id"::text = ft_id;
        -- Two sections out and three in at the first one's place: every other section moves down.
        FOR tbl IN SELECT c.table_name FROM information_schema.columns c
                    WHERE c.table_schema = 'public' AND c.column_name = '_path'
                      AND left(c.table_name, 16) = 'programs_blocks_' LOOP
          EXECUTE format('UPDATE %I SET "_order" = "_order" + CASE WHEN "_order" > $2 THEN 1 ELSE 2 END WHERE "_parent_id" = $1 AND "_path" = $4 AND "_order" > $3', tbl)
            USING p."id", hi, lo, 'sections'::text;
        END LOOP;
        INSERT INTO "programs_blocks_rich_text" ("_order", "_parent_id", "_path", "id", "layout") VALUES (lo, p."id", 'sections', nb, 'notebook');
        INSERT INTO "programs_blocks_rich_text_locales" ("body", "_locale", "_parent_id") VALUES (body, 'bg', nb);
        INSERT INTO "programs_blocks_steps" ("_order", "_parent_id", "_path", "id", "callout_cta_destination", "layout") VALUES (lo + 1, p."id", 'sections', st, 'vouchers', 'band');
        INSERT INTO "programs_blocks_steps_locales" ("heading", "highlight", "lead", "callout_heading", "callout_text", "callout_cta_label", "_locale", "_parent_id")
        VALUES ('Как да кандидатствате за безплатен ваучер', 'безплатен ваучер',
                'ЕВРО-АЛИАНС ООД има сключено споразумение с Агенция по заетостта за обучения с ваучери.',
                'Внимание!',
                'Преди да кандидатствате първо се свържете с ЕВРО-АЛИАНС ООД за съгласуване на вашето обучение! Тел.: 0886 601 108, e-mail: office@euro-alliance.net',
                'Обучение с ваучери', 'bg', st);
        FOR n IN 1..array_length(steps, 1) LOOP
          item := substr(md5('v0.61.0 step ' || n || ' of programme ' || p."id"), 1, 24);
          INSERT INTO "programs_blocks_steps_items" ("_order", "_parent_id", "id") VALUES (n, st, item);
          INSERT INTO "programs_blocks_steps_items_locales" ("title", "_locale", "_parent_id") VALUES (steps[n], 'bg', item);
        END LOOP;
        INSERT INTO "programs_blocks_stickers" ("_order", "_parent_id", "_path", "id", "anchor") VALUES (lo + 2, p."id", 'sections', sh, 'programi');
        INSERT INTO "programs_blocks_stickers_locales" ("heading", "highlight", "lead", "_locale", "_parent_id")
        VALUES ('Програми по информационни технологии', 'технологии',
                'Компютърните курсове включват широко използвани програмни продукти с приложение в офис работата, графичната обработка, работа в Интернет и специализирани програмни продукти.',
                'bg', sh);
        FOR n IN 1..array_length(names, 1) LOOP
          item := substr(md5('v0.61.0 sticker ' || n || ' of programme ' || p."id"), 1, 24);
          INSERT INTO "programs_blocks_stickers_items" ("_order", "_parent_id", "id", "sticker") VALUES (n, sh, item, topics[n]::"enum_programs_blocks_stickers_items_sticker");
          INSERT INTO "programs_blocks_stickers_items_locales" ("title", "_locale", "_parent_id") VALUES (names[n], 'bg', item);
        END LOOP;
      END IF;
      FOR v IN SELECT "id" FROM "_programs_v" WHERE "parent_id" = p."id" LOOP

        UPDATE "_programs_v_locales" SET "version_hero_heading" = 'Компютърно обучение за възрастни', "version_hero_highlight" = 'за възрастни'
         WHERE "_parent_id" = v."id" AND "_locale" = 'bg'
           AND "version_hero_heading" = 'Компютърно обучение' AND "version_hero_highlight" = 'обучение';
        UPDATE "_programs_v_locales" SET "version_hero_lead" = 'Професионални компютърни курсове и индивидуално обучение'
         WHERE "_parent_id" = v."id" AND "_locale" = 'bg' AND "version_hero_lead" = 'Професионални компютърни курсове и индивидуално обучение за възрастни: офис програми, интернет, уеб и графичен дизайн и специализиран софтуер.';
        UPDATE "_programs_v_locales" SET "version_upcoming_lead" = 'Обучение с ваучери по програма на Агенция по заетостта.'
         WHERE "_parent_id" = v."id" AND "_locale" = 'bg'
           AND ("version_upcoming_lead" IS NULL OR "version_upcoming_lead" = '');

        ic_id := NULL; ft_id := NULL;
        SELECT b."id"::text, b."_order" INTO ic_id, ic_o
          FROM "_programs_v_blocks_index_cards" b
          JOIN "_programs_v_blocks_index_cards_locales" l ON l."_parent_id" = b."id" AND l."_locale" = 'bg'
         WHERE b."_parent_id" = v."id" AND b."_path" = 'version.sections'
           AND l."heading" = 'Програми по информационни технологии'
           AND l."lead" = 'Курсовете включват широко използвани програмни продукти за офис работа, графична обработка, работа в интернет и специализирани програми.'
           AND (SELECT count(*) FROM "_programs_v_blocks_index_cards_cards_rows" r
                  JOIN "_programs_v_blocks_index_cards_cards" c ON c."id" = r."_parent_id"
                 WHERE c."_parent_id" = b."id") = 8
         LIMIT 1;
        SELECT b."id"::text, b."_order" INTO ft_id, ft_o
          FROM "_programs_v_blocks_features" b
          JOIN "_programs_v_blocks_features_locales" l ON l."_parent_id" = b."id" AND l."_locale" = 'bg'
         WHERE b."_parent_id" = v."id" AND b."_path" = 'version.sections'
           AND l."heading" = 'Как протичат курсовете' AND l."callout_heading" = 'Безплатно с ваучер'
           AND (SELECT count(*) FROM "_programs_v_blocks_features_items" i WHERE i."_parent_id" = b."id") = 3
         LIMIT 1;
        IF ic_id IS NOT NULL AND ft_id IS NOT NULL THEN
          lo := least(ic_o, ft_o); hi := greatest(ic_o, ft_o);
          DELETE FROM "_programs_v_blocks_index_cards" WHERE "id"::text = ic_id;
          DELETE FROM "_programs_v_blocks_features" WHERE "id"::text = ft_id;
          -- Two sections out and three in at the first one's place: every other section moves down.
          FOR tbl IN SELECT c.table_name FROM information_schema.columns c
                      WHERE c.table_schema = 'public' AND c.column_name = '_path'
                        AND left(c.table_name, 19) = '_programs_v_blocks_' LOOP
            EXECUTE format('UPDATE %I SET "_order" = "_order" + CASE WHEN "_order" > $2 THEN 1 ELSE 2 END WHERE "_parent_id" = $1 AND "_path" = $4 AND "_order" > $3', tbl)
              USING v."id", hi, lo, 'version.sections'::text;
          END LOOP;
          INSERT INTO "_programs_v_blocks_rich_text" ("_order", "_parent_id", "_path", "_uuid", "layout") VALUES (lo, v."id", 'version.sections', nb, 'notebook') RETURNING "id" INTO nb_v;
          INSERT INTO "_programs_v_blocks_rich_text_locales" ("body", "_locale", "_parent_id") VALUES (body, 'bg', nb_v);
          INSERT INTO "_programs_v_blocks_steps" ("_order", "_parent_id", "_path", "_uuid", "callout_cta_destination", "layout") VALUES (lo + 1, v."id", 'version.sections', st, 'vouchers', 'band') RETURNING "id" INTO st_v;
          INSERT INTO "_programs_v_blocks_steps_locales" ("heading", "highlight", "lead", "callout_heading", "callout_text", "callout_cta_label", "_locale", "_parent_id")
          VALUES ('Как да кандидатствате за безплатен ваучер', 'безплатен ваучер',
                  'ЕВРО-АЛИАНС ООД има сключено споразумение с Агенция по заетостта за обучения с ваучери.',
                  'Внимание!',
                  'Преди да кандидатствате първо се свържете с ЕВРО-АЛИАНС ООД за съгласуване на вашето обучение! Тел.: 0886 601 108, e-mail: office@euro-alliance.net',
                  'Обучение с ваучери', 'bg', st_v);
          FOR n IN 1..array_length(steps, 1) LOOP
            item := substr(md5('v0.61.0 step ' || n || ' of programme ' || p."id"), 1, 24);
            INSERT INTO "_programs_v_blocks_steps_items" ("_order", "_parent_id", "_uuid") VALUES (n, st_v, item) RETURNING "id" INTO item_v;
            INSERT INTO "_programs_v_blocks_steps_items_locales" ("title", "_locale", "_parent_id") VALUES (steps[n], 'bg', item_v);
          END LOOP;
          INSERT INTO "_programs_v_blocks_stickers" ("_order", "_parent_id", "_path", "_uuid", "anchor") VALUES (lo + 2, v."id", 'version.sections', sh, 'programi') RETURNING "id" INTO sh_v;
          INSERT INTO "_programs_v_blocks_stickers_locales" ("heading", "highlight", "lead", "_locale", "_parent_id")
          VALUES ('Програми по информационни технологии', 'технологии',
                  'Компютърните курсове включват широко използвани програмни продукти с приложение в офис работата, графичната обработка, работа в Интернет и специализирани програмни продукти.',
                  'bg', sh_v);
          FOR n IN 1..array_length(names, 1) LOOP
            item := substr(md5('v0.61.0 sticker ' || n || ' of programme ' || p."id"), 1, 24);
            INSERT INTO "_programs_v_blocks_stickers_items" ("_order", "_parent_id", "_uuid", "sticker") VALUES (n, sh_v, item, topics[n]::"enum__programs_v_blocks_stickers_items_sticker") RETURNING "id" INTO item_v;
            INSERT INTO "_programs_v_blocks_stickers_items_locales" ("title", "_locale", "_parent_id") VALUES (names[n], 'bg', item_v);
          END LOOP;
        END IF;
      END LOOP;
    END LOOP;
   END $$;
   UPDATE "courses_locales" SET "title" = 'Базово ниво на общи дигитални умения' WHERE "_locale" = 'bg' AND "slug" = 'digitalni-umenia-bazovo-nivo' AND "title" = 'Дигитални умения – базово ниво';
   UPDATE "courses_locales" SET "level_name" = 'Базово ниво (ниво 1 и 2 съгласно DigComp)' WHERE "_locale" = 'bg' AND "slug" = 'digitalni-umenia-bazovo-nivo' AND "level_name" = 'Базово ниво (ниво 1 и 2 по DigComp)';
   UPDATE "courses_locales" SET "program" = '„Развитие на човешките ресурси“ 2021–2027' WHERE "_locale" = 'bg' AND "slug" = 'digitalni-umenia-bazovo-nivo' AND ("program" IS NULL OR "program" = '');
   UPDATE "courses_locales" SET "title" = 'Средно ниво на общи дигитални умения' WHERE "_locale" = 'bg' AND "slug" = 'digitalni-umenia-sredno-nivo' AND "title" = 'Дигитални умения – средно ниво';
   UPDATE "courses_locales" SET "level_name" = 'Средно ниво (ниво 3 и 4 съгласно DigComp)' WHERE "_locale" = 'bg' AND "slug" = 'digitalni-umenia-sredno-nivo' AND "level_name" = 'Средно ниво (ниво 3 и 4 по DigComp)';
   UPDATE "courses_locales" SET "program" = '„Развитие на човешките ресурси“ 2021–2027' WHERE "_locale" = 'bg' AND "slug" = 'digitalni-umenia-sredno-nivo' AND ("program" IS NULL OR "program" = '');
   UPDATE "_courses_v_locales" SET "version_title" = 'Базово ниво на общи дигитални умения' WHERE "_locale" = 'bg' AND "version_slug" = 'digitalni-umenia-bazovo-nivo' AND "version_title" = 'Дигитални умения – базово ниво';
   UPDATE "_courses_v_locales" SET "version_level_name" = 'Базово ниво (ниво 1 и 2 съгласно DigComp)' WHERE "_locale" = 'bg' AND "version_slug" = 'digitalni-umenia-bazovo-nivo' AND "version_level_name" = 'Базово ниво (ниво 1 и 2 по DigComp)';
   UPDATE "_courses_v_locales" SET "version_program" = '„Развитие на човешките ресурси“ 2021–2027' WHERE "_locale" = 'bg' AND "version_slug" = 'digitalni-umenia-bazovo-nivo' AND ("version_program" IS NULL OR "version_program" = '');
   UPDATE "_courses_v_locales" SET "version_title" = 'Средно ниво на общи дигитални умения' WHERE "_locale" = 'bg' AND "version_slug" = 'digitalni-umenia-sredno-nivo' AND "version_title" = 'Дигитални умения – средно ниво';
   UPDATE "_courses_v_locales" SET "version_level_name" = 'Средно ниво (ниво 3 и 4 съгласно DigComp)' WHERE "_locale" = 'bg' AND "version_slug" = 'digitalni-umenia-sredno-nivo' AND "version_level_name" = 'Средно ниво (ниво 3 и 4 по DigComp)';
   UPDATE "_courses_v_locales" SET "version_program" = '„Развитие на човешките ресурси“ 2021–2027' WHERE "_locale" = 'bg' AND "version_slug" = 'digitalni-umenia-sredno-nivo' AND ("version_program" IS NULL OR "version_program" = '');`)
}

// The sections this version added go; the two it replaced aren't brought back (src/seed/programs.ts at
// v0.60.0 has them).
export async function down({ db }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   DELETE FROM "programs_blocks_rich_text" WHERE "layout" = 'notebook';
   DELETE FROM "_programs_v_blocks_rich_text" WHERE "layout" = 'notebook';
   DELETE FROM "programs_blocks_steps" WHERE "layout" = 'band';
   DELETE FROM "_programs_v_blocks_steps" WHERE "layout" = 'band';
   UPDATE "programs_locales" l SET "hero_heading" = 'Компютърно обучение', "hero_highlight" = 'обучение'
     FROM "programs" p WHERE p."id" = l."_parent_id" AND p."type" = 'computer'
      AND l."hero_heading" = 'Компютърно обучение за възрастни' AND l."hero_highlight" = 'за възрастни';
   UPDATE "programs_locales" l SET "hero_lead" = 'Професионални компютърни курсове и индивидуално обучение за възрастни: офис програми, интернет, уеб и графичен дизайн и специализиран софтуер.'
     FROM "programs" p WHERE p."id" = l."_parent_id" AND p."type" = 'computer' AND l."hero_lead" = 'Професионални компютърни курсове и индивидуално обучение';
   UPDATE "_programs_v_locales" l SET "version_hero_heading" = 'Компютърно обучение', "version_hero_highlight" = 'обучение'
     FROM "_programs_v" v WHERE v."id" = l."_parent_id" AND v."version_type" = 'computer'
      AND l."version_hero_heading" = 'Компютърно обучение за възрастни' AND l."version_hero_highlight" = 'за възрастни';
   UPDATE "_programs_v_locales" l SET "version_hero_lead" = 'Професионални компютърни курсове и индивидуално обучение за възрастни: офис програми, интернет, уеб и графичен дизайн и специализиран софтуер.'
     FROM "_programs_v" v WHERE v."id" = l."_parent_id" AND v."version_type" = 'computer' AND l."version_hero_lead" = 'Професионални компютърни курсове и индивидуално обучение';
   UPDATE "courses_locales" SET "title" = 'Дигитални умения – базово ниво' WHERE "_locale" = 'bg' AND "slug" = 'digitalni-umenia-bazovo-nivo' AND "title" = 'Базово ниво на общи дигитални умения';
   UPDATE "courses_locales" SET "level_name" = 'Базово ниво (ниво 1 и 2 по DigComp)' WHERE "_locale" = 'bg' AND "slug" = 'digitalni-umenia-bazovo-nivo' AND "level_name" = 'Базово ниво (ниво 1 и 2 съгласно DigComp)';
   UPDATE "courses_locales" SET "program" = NULL WHERE "_locale" = 'bg' AND "slug" = 'digitalni-umenia-bazovo-nivo' AND "program" = '„Развитие на човешките ресурси“ 2021–2027';
   UPDATE "courses_locales" SET "title" = 'Дигитални умения – средно ниво' WHERE "_locale" = 'bg' AND "slug" = 'digitalni-umenia-sredno-nivo' AND "title" = 'Средно ниво на общи дигитални умения';
   UPDATE "courses_locales" SET "level_name" = 'Средно ниво (ниво 3 и 4 по DigComp)' WHERE "_locale" = 'bg' AND "slug" = 'digitalni-umenia-sredno-nivo' AND "level_name" = 'Средно ниво (ниво 3 и 4 съгласно DigComp)';
   UPDATE "courses_locales" SET "program" = NULL WHERE "_locale" = 'bg' AND "slug" = 'digitalni-umenia-sredno-nivo' AND "program" = '„Развитие на човешките ресурси“ 2021–2027';
   UPDATE "_courses_v_locales" SET "version_title" = 'Дигитални умения – базово ниво' WHERE "_locale" = 'bg' AND "version_slug" = 'digitalni-umenia-bazovo-nivo' AND "version_title" = 'Базово ниво на общи дигитални умения';
   UPDATE "_courses_v_locales" SET "version_level_name" = 'Базово ниво (ниво 1 и 2 по DigComp)' WHERE "_locale" = 'bg' AND "version_slug" = 'digitalni-umenia-bazovo-nivo' AND "version_level_name" = 'Базово ниво (ниво 1 и 2 съгласно DigComp)';
   UPDATE "_courses_v_locales" SET "version_program" = NULL WHERE "_locale" = 'bg' AND "version_slug" = 'digitalni-umenia-bazovo-nivo' AND "version_program" = '„Развитие на човешките ресурси“ 2021–2027';
   UPDATE "_courses_v_locales" SET "version_title" = 'Дигитални умения – средно ниво' WHERE "_locale" = 'bg' AND "version_slug" = 'digitalni-umenia-sredno-nivo' AND "version_title" = 'Средно ниво на общи дигитални умения';
   UPDATE "_courses_v_locales" SET "version_level_name" = 'Средно ниво (ниво 3 и 4 по DigComp)' WHERE "_locale" = 'bg' AND "version_slug" = 'digitalni-umenia-sredno-nivo' AND "version_level_name" = 'Средно ниво (ниво 3 и 4 съгласно DigComp)';
   UPDATE "_courses_v_locales" SET "version_program" = NULL WHERE "_locale" = 'bg' AND "version_slug" = 'digitalni-umenia-sredno-nivo' AND "version_program" = '„Развитие на човешките ресурси“ 2021–2027';`)
  await db.execute(sql`
   DROP TABLE "programs_blocks_stickers_items" CASCADE;
  DROP TABLE "programs_blocks_stickers_items_locales" CASCADE;
  DROP TABLE "programs_blocks_stickers" CASCADE;
  DROP TABLE "programs_blocks_stickers_locales" CASCADE;
  DROP TABLE "_programs_v_blocks_stickers_items" CASCADE;
  DROP TABLE "_programs_v_blocks_stickers_items_locales" CASCADE;
  DROP TABLE "_programs_v_blocks_stickers" CASCADE;
  DROP TABLE "_programs_v_blocks_stickers_locales" CASCADE;
  ALTER TABLE "programs_blocks_steps" DROP COLUMN "layout";
  ALTER TABLE "programs_blocks_rich_text" DROP COLUMN "layout";
  ALTER TABLE "programs_locales" DROP COLUMN "upcoming_lead";
  ALTER TABLE "_programs_v_blocks_steps" DROP COLUMN "layout";
  ALTER TABLE "_programs_v_blocks_rich_text" DROP COLUMN "layout";
  ALTER TABLE "_programs_v_locales" DROP COLUMN "version_upcoming_lead";
  DROP TYPE "public"."enum_programs_blocks_steps_layout";
  DROP TYPE "public"."enum_programs_blocks_rich_text_layout";
  DROP TYPE "public"."enum_programs_blocks_stickers_items_sticker";
  DROP TYPE "public"."enum__programs_v_blocks_steps_layout";
  DROP TYPE "public"."enum__programs_v_blocks_rich_text_layout";
  DROP TYPE "public"."enum__programs_v_blocks_stickers_items_sticker";`)
}
