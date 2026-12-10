import { type MigrateDownArgs, type MigrateUpArgs, sql } from '@payloadcms/db-postgres'

// «Педагогически специалисти» on the profession page's layout, in the old site's words (Trello #52,
// Figma 237:3686 / 249:3908).
//
// The schema: the «Teachers» sticker (books and an apple, 803:6490) in every list of stickers; a
// «Стикер в ъгъла на листа» on a «Текст» section (the notebook's own sticker); «Тъмна лента» among
// a «Стъпки» section's layouts (the navy band without the voucher kicker: its two types are made
// again with the new value, since a value added to a type can't be used in the same transaction);
// and a teachers' programme has no «Тема» any more (the five themes were ours, not the old site's).
//
// The data, for a database seeded before this version (the seed only fills an empty one). On the
// teachers' programme, in its published row and in every version of it: the hero's lead, while it
// still reads as seeded; the two seeded sections «Как протичат обученията» (figures) and «Формати
// на обучение» (features) replaced, in their places, by the notebook and the navy band, but only
// while both still read as seeded (their headings, 4 figures and 3 cards): a page edited in the
// admin keeps its sections, and is then changed by hand; «Списък на програмите» loses its lead and
// gets its highlight, while the lead is the seeded one. The 29 programmes: each takes the old
// site's full title while it still has the first build's shorter one (14 of 29 differ), and the
// list its official order 01–29 while it is still in the seeded order by theme. Every text is
// euro-alliance.net's (the card). SQL only (docs/git-workflow.md).
export async function up({ db }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   CREATE TYPE "public"."enum_programs_blocks_rich_text_sticker" AS ENUM('english', 'german', 'french', 'italian', 'spanish', 'russian', 'bulgarian', 'exam-prep', 'exams', 'student', 'teaching', 'professional', 'corporate', 'computer', 'farming', 'translation', 'accounting', 'customs', 'banking', 'management', 'small-business', 'office', 'sales', 'marketing', 'business-it', 'security', 'hotel', 'cooking', 'catering', 'tour-guide', 'travel', 'animation', 'plant-protection', 'floristry', 'real-estate', 'hardware-and-networks', 'word-processing', 'spreadsheets', 'presentations', 'internet-and-email', 'databases', 'web-and-graphic-design', 'specialised-software', 'teachers');
  CREATE TYPE "public"."enum__programs_v_blocks_rich_text_sticker" AS ENUM('english', 'german', 'french', 'italian', 'spanish', 'russian', 'bulgarian', 'exam-prep', 'exams', 'student', 'teaching', 'professional', 'corporate', 'computer', 'farming', 'translation', 'accounting', 'customs', 'banking', 'management', 'small-business', 'office', 'sales', 'marketing', 'business-it', 'security', 'hotel', 'cooking', 'catering', 'tour-guide', 'travel', 'animation', 'plant-protection', 'floristry', 'real-estate', 'hardware-and-networks', 'word-processing', 'spreadsheets', 'presentations', 'internet-and-email', 'databases', 'web-and-graphic-design', 'specialised-software', 'teachers');
  ALTER TYPE "public"."enum_courses_topic" ADD VALUE 'teachers';
  ALTER TYPE "public"."enum__courses_v_version_topic" ADD VALUE 'teachers';
  ALTER TABLE "programs_blocks_steps" ALTER COLUMN "layout" SET DATA TYPE text;
  ALTER TABLE "programs_blocks_steps" ALTER COLUMN "layout" SET DEFAULT 'list'::text;
  DROP TYPE "public"."enum_programs_blocks_steps_layout";
  CREATE TYPE "public"."enum_programs_blocks_steps_layout" AS ENUM('list', 'band', 'plainBand');
  ALTER TABLE "programs_blocks_steps" ALTER COLUMN "layout" SET DEFAULT 'list'::"public"."enum_programs_blocks_steps_layout";
  ALTER TABLE "programs_blocks_steps" ALTER COLUMN "layout" SET DATA TYPE "public"."enum_programs_blocks_steps_layout" USING "layout"::"public"."enum_programs_blocks_steps_layout";
  ALTER TYPE "public"."enum_programs_blocks_stickers_items_sticker" ADD VALUE 'teachers';
  ALTER TYPE "public"."enum_programs_hero_sticker" ADD VALUE 'teachers';
  ALTER TABLE "_programs_v_blocks_steps" ALTER COLUMN "layout" SET DATA TYPE text;
  ALTER TABLE "_programs_v_blocks_steps" ALTER COLUMN "layout" SET DEFAULT 'list'::text;
  DROP TYPE "public"."enum__programs_v_blocks_steps_layout";
  CREATE TYPE "public"."enum__programs_v_blocks_steps_layout" AS ENUM('list', 'band', 'plainBand');
  ALTER TABLE "_programs_v_blocks_steps" ALTER COLUMN "layout" SET DEFAULT 'list'::"public"."enum__programs_v_blocks_steps_layout";
  ALTER TABLE "_programs_v_blocks_steps" ALTER COLUMN "layout" SET DATA TYPE "public"."enum__programs_v_blocks_steps_layout" USING "layout"::"public"."enum__programs_v_blocks_steps_layout";
  ALTER TYPE "public"."enum__programs_v_blocks_stickers_items_sticker" ADD VALUE 'teachers';
  ALTER TYPE "public"."enum__programs_v_version_hero_sticker" ADD VALUE 'teachers';
  ALTER TYPE "public"."enum_professions_topic" ADD VALUE 'teachers';
  ALTER TYPE "public"."enum__professions_v_version_topic" ADD VALUE 'teachers';
  ALTER TYPE "public"."enum_home_programs_cards_sticker" ADD VALUE 'teachers';
  ALTER TYPE "public"."enum_home_about_sticker" ADD VALUE 'teachers';
  ALTER TABLE "programs_blocks_rich_text" ADD COLUMN "sticker" "enum_programs_blocks_rich_text_sticker";
  ALTER TABLE "_programs_v_blocks_rich_text" ADD COLUMN "sticker" "enum__programs_v_blocks_rich_text_sticker";
  ALTER TABLE "teacher_programmes_locales" DROP COLUMN "theme";
  ALTER TABLE "_teacher_programmes_v_locales" DROP COLUMN "version_theme";`)
  await db.execute(sql`
   DO $$
   DECLARE
     p record; v record;
     fg_id text; ft_id text; fg_o int; ft_o int; lo int; hi int; n int;
     nb text; st text; item text;
     nb_v int; st_v int; item_v int;
     body jsonb := '{"root": {"type": "root", "format": "", "indent": 0, "version": 1, "direction": "ltr", "children": [{"type": "heading", "tag": "h2", "format": "", "indent": 0, "version": 1, "direction": "ltr", "children": [{"type": "text", "text": "29 одобрени програми", "format": 0, "style": "", "mode": "normal", "detail": 0, "version": 1}]}, {"type": "paragraph", "format": "", "indent": 0, "version": 1, "direction": "ltr", "textFormat": 0, "children": [{"type": "text", "text": "Програми за обучение на: учители, директори, възпитатели, психолози, логопеди, педагогически съветници.", "format": 0, "style": "", "mode": "normal", "detail": 0, "version": 1}]}, {"type": "list", "format": "", "indent": 0, "version": 1, "direction": "ltr", "listType": "bullet", "tag": "ul", "start": 1, "children": [{"type": "listitem", "format": "", "indent": 0, "version": 1, "direction": "ltr", "value": 1, "children": [{"type": "text", "text": "Групово обучение – от 10 до 25 лица (според вида на програмата).", "format": 0, "style": "", "mode": "normal", "detail": 0, "version": 1}]}, {"type": "listitem", "format": "", "indent": 0, "version": 1, "direction": "ltr", "value": 2, "children": [{"type": "text", "text": "Хорариум на програмите – 16, 18, 32 или 48 учебни часа.", "format": 0, "style": "", "mode": "normal", "detail": 0, "version": 1}]}]}, {"type": "paragraph", "format": "", "indent": 0, "version": 1, "direction": "ltr", "textFormat": 0, "children": [{"type": "text", "text": "Програмите за обучение предоставят на педагогическите специалисти 1, 2 или 3 кредита. Преминалите обучение получават Удостоверение с присъдени брой кредити по Наредба 12 / 01.09.2016 г.", "format": 0, "style": "", "mode": "normal", "detail": 0, "version": 1}]}, {"type": "quote", "format": "", "indent": 0, "version": 1, "direction": "ltr", "children": [{"type": "text", "text": "1, 2 или 3 кредита", "format": 0, "style": "", "mode": "normal", "detail": 0, "version": 1}]}]}}';
     formats text[] := ARRAY[
       'Обучения на място',
       'Изнесени обучения',
       'Безплатно обучение по ОП Наука и образование за интелигентен растеж'];
   BEGIN
    FOR p IN SELECT "id" FROM "programs" WHERE "type" = 'teachers' LOOP
      -- A section keeps its id in the published row and in every version of it.
      nb := substr(md5('v0.62.0 notebook of programme ' || p."id"), 1, 24);
      st := substr(md5('v0.62.0 formats band of programme ' || p."id"), 1, 24);

      UPDATE "programs_locales" SET "hero_lead" = 'По одобрени от МОН програми за педагогически кадри с придобиване на кредити'
       WHERE "_parent_id" = p."id" AND "_locale" = 'bg' AND "hero_lead" = 'Програми за квалификация на учители, директори, възпитатели, психолози, логопеди и педагогически съветници, с присъждане на кредити.';

      fg_id := NULL; ft_id := NULL;
      SELECT b."id"::text, b."_order" INTO fg_id, fg_o
        FROM "programs_blocks_figures" b
        JOIN "programs_blocks_figures_locales" l ON l."_parent_id" = b."id" AND l."_locale" = 'bg'
       WHERE b."_parent_id" = p."id" AND b."_path" = 'sections'
         AND l."heading" = 'Как протичат обученията'
         AND (SELECT count(*) FROM "programs_blocks_figures_items" i WHERE i."_parent_id" = b."id") = 4
       LIMIT 1;
      SELECT b."id"::text, b."_order" INTO ft_id, ft_o
        FROM "programs_blocks_features" b
        JOIN "programs_blocks_features_locales" l ON l."_parent_id" = b."id" AND l."_locale" = 'bg'
       WHERE b."_parent_id" = p."id" AND b."_path" = 'sections'
         AND l."heading" = 'Формати на обучение'
         AND (SELECT count(*) FROM "programs_blocks_features_items" i WHERE i."_parent_id" = b."id") = 3
       LIMIT 1;
      IF fg_id IS NOT NULL AND ft_id IS NOT NULL THEN
        -- Two sections out and two in, at the same two places: no other section moves.
        lo := least(fg_o, ft_o); hi := greatest(fg_o, ft_o);
        DELETE FROM "programs_blocks_figures" WHERE "id"::text = fg_id;
        DELETE FROM "programs_blocks_features" WHERE "id"::text = ft_id;
        INSERT INTO "programs_blocks_rich_text" ("_order", "_parent_id", "_path", "id", "layout", "sticker") VALUES (lo, p."id", 'sections', nb, 'notebook', 'teachers');
        INSERT INTO "programs_blocks_rich_text_locales" ("body", "_locale", "_parent_id") VALUES (body, 'bg', nb);
        INSERT INTO "programs_blocks_steps" ("_order", "_parent_id", "_path", "id", "callout_cta_destination", "layout") VALUES (hi, p."id", 'sections', st, 'otherInquiry', 'plainBand');
        INSERT INTO "programs_blocks_steps_locales" ("heading", "highlight", "callout_cta_label", "_locale", "_parent_id")
        VALUES ('Обучения за педагогически специалисти', 'педагогически специалисти', 'Заявете обучение', 'bg', st);
        FOR n IN 1..array_length(formats, 1) LOOP
          item := substr(md5('v0.62.0 format ' || n || ' of programme ' || p."id"), 1, 24);
          INSERT INTO "programs_blocks_steps_items" ("_order", "_parent_id", "id") VALUES (n, st, item);
          INSERT INTO "programs_blocks_steps_items_locales" ("title", "_locale", "_parent_id") VALUES (formats[n], 'bg', item);
        END LOOP;
      END IF;
      -- «Списък на програмите»: its lead (ours) goes and «програмите» is highlighted.
      UPDATE "programs_blocks_teacher_programmes_locales" l SET "lead" = NULL, "highlight" = 'програмите'
        FROM "programs_blocks_teacher_programmes" b
       WHERE l."_parent_id" = b."id" AND l."_locale" = 'bg' AND b."_parent_id" = p."id" AND b."_path" = 'sections'
         AND l."heading" = 'Списък на програмите' AND l."lead" = '29 програми, одобрени за обучение на педагогически специалисти, подредени по тема. Номерата следват официалния списък.';

      FOR v IN SELECT "id" FROM "_programs_v" WHERE "parent_id" = p."id" LOOP

        UPDATE "_programs_v_locales" SET "version_hero_lead" = 'По одобрени от МОН програми за педагогически кадри с придобиване на кредити'
         WHERE "_parent_id" = v."id" AND "_locale" = 'bg' AND "version_hero_lead" = 'Програми за квалификация на учители, директори, възпитатели, психолози, логопеди и педагогически съветници, с присъждане на кредити.';

        fg_id := NULL; ft_id := NULL;
        SELECT b."id"::text, b."_order" INTO fg_id, fg_o
          FROM "_programs_v_blocks_figures" b
          JOIN "_programs_v_blocks_figures_locales" l ON l."_parent_id" = b."id" AND l."_locale" = 'bg'
         WHERE b."_parent_id" = v."id" AND b."_path" = 'version.sections'
           AND l."heading" = 'Как протичат обученията'
           AND (SELECT count(*) FROM "_programs_v_blocks_figures_items" i WHERE i."_parent_id" = b."id") = 4
         LIMIT 1;
        SELECT b."id"::text, b."_order" INTO ft_id, ft_o
          FROM "_programs_v_blocks_features" b
          JOIN "_programs_v_blocks_features_locales" l ON l."_parent_id" = b."id" AND l."_locale" = 'bg'
         WHERE b."_parent_id" = v."id" AND b."_path" = 'version.sections'
           AND l."heading" = 'Формати на обучение'
           AND (SELECT count(*) FROM "_programs_v_blocks_features_items" i WHERE i."_parent_id" = b."id") = 3
         LIMIT 1;
        IF fg_id IS NOT NULL AND ft_id IS NOT NULL THEN
          -- Two sections out and two in, at the same two places: no other section moves.
          lo := least(fg_o, ft_o); hi := greatest(fg_o, ft_o);
          DELETE FROM "_programs_v_blocks_figures" WHERE "id"::text = fg_id;
          DELETE FROM "_programs_v_blocks_features" WHERE "id"::text = ft_id;
          INSERT INTO "_programs_v_blocks_rich_text" ("_order", "_parent_id", "_path", "_uuid", "layout", "sticker") VALUES (lo, v."id", 'version.sections', nb, 'notebook', 'teachers') RETURNING "id" INTO nb_v;
          INSERT INTO "_programs_v_blocks_rich_text_locales" ("body", "_locale", "_parent_id") VALUES (body, 'bg', nb_v);
          INSERT INTO "_programs_v_blocks_steps" ("_order", "_parent_id", "_path", "_uuid", "callout_cta_destination", "layout") VALUES (hi, v."id", 'version.sections', st, 'otherInquiry', 'plainBand') RETURNING "id" INTO st_v;
          INSERT INTO "_programs_v_blocks_steps_locales" ("heading", "highlight", "callout_cta_label", "_locale", "_parent_id")
          VALUES ('Обучения за педагогически специалисти', 'педагогически специалисти', 'Заявете обучение', 'bg', st_v);
          FOR n IN 1..array_length(formats, 1) LOOP
            item := substr(md5('v0.62.0 format ' || n || ' of programme ' || p."id"), 1, 24);
            INSERT INTO "_programs_v_blocks_steps_items" ("_order", "_parent_id", "_uuid") VALUES (n, st_v, item) RETURNING "id" INTO item_v;
            INSERT INTO "_programs_v_blocks_steps_items_locales" ("title", "_locale", "_parent_id") VALUES (formats[n], 'bg', item_v);
          END LOOP;
        END IF;
        -- «Списък на програмите»: its lead (ours) goes and «програмите» is highlighted.
        UPDATE "_programs_v_blocks_teacher_programmes_locales" l SET "lead" = NULL, "highlight" = 'програмите'
          FROM "_programs_v_blocks_teacher_programmes" b
         WHERE l."_parent_id" = b."id" AND l."_locale" = 'bg' AND b."_parent_id" = v."id" AND b."_path" = 'version.sections'
           AND l."heading" = 'Списък на програмите' AND l."lead" = '29 програми, одобрени за обучение на педагогически специалисти, подредени по тема. Номерата следват официалния списък.';

      END LOOP;
    END LOOP;
   END $$;

   -- The 29 programmes: the old site's full title for each one that still has the first build's
   -- shorter title, by its number, in the published row and in every version.
   CREATE TEMPORARY TABLE "teacher_titles_062" ("number" varchar, "was" varchar, "now" varchar) ON COMMIT DROP;
   INSERT INTO "teacher_titles_062" VALUES
      ('13', '3D принтерът в учебния процес', '3D принтера в учебния процес'),
      ('22', 'Дигитално гражданство, защита на личните данни и киберсигурност', 'Дигитално гражданство. Защита на личните данни и киберсигурност. Опасности за децата в мрежата. Детска престъпност, наказателна и административна отговорност на деца и родители.'),
      ('23', 'Киберсигурност, опасности и престъпления в мрежата', 'Киберсигурност, опасности и престъпления в мрежата, защита на личните данни и отговорности на деца и родители.'),
      ('24', 'Иновативни методи с компютърни технологии, интерактивно обучение', 'Иновативни методи в преподаването с използване на компютърни технологии. Интерактивно обучение и презентиране.'),
      ('07', 'Комуникация на английски език при участия в международни проекти', 'Усъвършенстване на умения за комуникация на английски език при участия в международни проекти'),
      ('08', 'Агресията: какво не знаем за нея', 'Агресията – какво не знаем за нея'),
      ('11', 'Конфликти: същност и протичане, умения за решаването им', 'Конфликти-същност и протичане. Изграждане на умения за решаване на конфликти.'),
      ('15', 'Стрес на работното място и начини за справяне', 'Стрес на работното място. Начини за справяне със стреса.'),
      ('25', 'Интерактивни форми на обучение и мотивация на преподавателите', 'Интерактивни форми на обучение и повишаване на мотивацията на преподавателите за прилагане на иновативни методи в преподаването.'),
      ('27', 'Ефективно участие на родителите в училищната общност', 'Ефективно участие на родителите и семейството в училищната общност'),
      ('09', 'Система за финансов контрол и управление в училището (СФУК)', 'Изграждане на система за финансов контрол и управление в училището (СФУК)'),
      ('16', 'Управление на качеството и училищни системи за качество', 'Управление на качеството. Изграждане на училищни системи за качество на образованието. Обучение за работни групи по самооценяване.'),
      ('28', 'GDPR: мерки в учебните заведения за защита на личните данни', 'GDPR – РЕГЛАМЕНТ (ЕС) 2016/679. Необходими мерки в учебните заведения по изискванията за защита на личните данни.'),
      ('29', 'Обучение за устойчиво развитие в професионалното образование', 'Обучение за устойчиво развитие в професионалното образование.');
   UPDATE "teacher_programmes_locales" l SET "title" = t."now"
     FROM "teacher_programmes" r, "teacher_titles_062" t
    WHERE l."_parent_id" = r."id" AND l."_locale" = 'bg' AND r."number" = t."number" AND l."title" = t."was";
   UPDATE "_teacher_programmes_v_locales" l SET "version_title" = t."now"
     FROM "_teacher_programmes_v" r, "teacher_titles_062" t
    WHERE l."_parent_id" = r."id" AND l."_locale" = 'bg' AND r."version_number" = t."number" AND l."version_title" = t."was";

   -- The official order 01–29, while the list is still in the first build's order (by theme): the
   -- rows' own order keys are dealt out again by number, so no key is made up. A list reordered
   -- or changed in the admin keeps its order.
   DO $$
   BEGIN
    IF (SELECT string_agg("number", ',' ORDER BY "_order") FROM "teacher_programmes") = '01,02,13,17,21,22,23,24,04,05,06,07,08,14,03,11,15,18,19,20,25,26,27,09,10,12,16,28,29' THEN
      UPDATE "teacher_programmes" r SET "_order" = k."_order"
        FROM (SELECT "id", row_number() OVER (ORDER BY "number") AS rn FROM "teacher_programmes") a
        JOIN (SELECT "_order", row_number() OVER (ORDER BY "_order") AS rn FROM "teacher_programmes") k ON k.rn = a.rn
       WHERE r."id" = a."id";
      UPDATE "_teacher_programmes_v" v SET "version__order" = r."_order"
        FROM "teacher_programmes" r WHERE v."parent_id" = r."id";
    END IF;
   END $$;`)
}

// The sections this version added go, and a books sticker chosen since becomes the globe; the two
// sections it replaced, the shorter titles, the themes and their order aren't brought back
// (src/seed/programs.ts at v0.61.0 has them).
export async function down({ db }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   DELETE FROM "programs_blocks_steps" WHERE "layout" = 'plainBand';
   DELETE FROM "_programs_v_blocks_steps" WHERE "layout" = 'plainBand';
   DELETE FROM "programs_blocks_rich_text" WHERE "sticker" = 'teachers';
   DELETE FROM "_programs_v_blocks_rich_text" WHERE "sticker" = 'teachers';
   UPDATE "courses" SET "topic" = 'teaching' WHERE "topic" = 'teachers';
   UPDATE "_courses_v" SET "version_topic" = 'teaching' WHERE "version_topic" = 'teachers';
   UPDATE "programs_blocks_stickers_items" SET "sticker" = 'teaching' WHERE "sticker" = 'teachers';
   UPDATE "_programs_v_blocks_stickers_items" SET "sticker" = 'teaching' WHERE "sticker" = 'teachers';
   UPDATE "programs" SET "hero_sticker" = 'teaching' WHERE "hero_sticker" = 'teachers';
   UPDATE "_programs_v" SET "version_hero_sticker" = 'teaching' WHERE "version_hero_sticker" = 'teachers';
   UPDATE "professions" SET "topic" = 'teaching' WHERE "topic" = 'teachers';
   UPDATE "_professions_v" SET "version_topic" = 'teaching' WHERE "version_topic" = 'teachers';
   UPDATE "home_programs_cards" SET "sticker" = 'teaching' WHERE "sticker" = 'teachers';
   UPDATE "home" SET "about_sticker" = 'teaching' WHERE "about_sticker" = 'teachers';`)
  await db.execute(sql`
   ALTER TABLE "courses" ALTER COLUMN "topic" SET DATA TYPE text;
  DROP TYPE "public"."enum_courses_topic";
  CREATE TYPE "public"."enum_courses_topic" AS ENUM('english', 'german', 'french', 'italian', 'spanish', 'russian', 'bulgarian', 'exam-prep', 'exams', 'student', 'teaching', 'professional', 'corporate', 'computer', 'farming', 'translation', 'accounting', 'customs', 'banking', 'management', 'small-business', 'office', 'sales', 'marketing', 'business-it', 'security', 'hotel', 'cooking', 'catering', 'tour-guide', 'travel', 'animation', 'plant-protection', 'floristry', 'real-estate', 'hardware-and-networks', 'word-processing', 'spreadsheets', 'presentations', 'internet-and-email', 'databases', 'web-and-graphic-design', 'specialised-software');
  ALTER TABLE "courses" ALTER COLUMN "topic" SET DATA TYPE "public"."enum_courses_topic" USING "topic"::"public"."enum_courses_topic";
  ALTER TABLE "_courses_v" ALTER COLUMN "version_topic" SET DATA TYPE text;
  DROP TYPE "public"."enum__courses_v_version_topic";
  CREATE TYPE "public"."enum__courses_v_version_topic" AS ENUM('english', 'german', 'french', 'italian', 'spanish', 'russian', 'bulgarian', 'exam-prep', 'exams', 'student', 'teaching', 'professional', 'corporate', 'computer', 'farming', 'translation', 'accounting', 'customs', 'banking', 'management', 'small-business', 'office', 'sales', 'marketing', 'business-it', 'security', 'hotel', 'cooking', 'catering', 'tour-guide', 'travel', 'animation', 'plant-protection', 'floristry', 'real-estate', 'hardware-and-networks', 'word-processing', 'spreadsheets', 'presentations', 'internet-and-email', 'databases', 'web-and-graphic-design', 'specialised-software');
  ALTER TABLE "_courses_v" ALTER COLUMN "version_topic" SET DATA TYPE "public"."enum__courses_v_version_topic" USING "version_topic"::"public"."enum__courses_v_version_topic";
  ALTER TABLE "programs_blocks_steps" ALTER COLUMN "layout" SET DATA TYPE text;
  ALTER TABLE "programs_blocks_steps" ALTER COLUMN "layout" SET DEFAULT 'list'::text;
  DROP TYPE "public"."enum_programs_blocks_steps_layout";
  CREATE TYPE "public"."enum_programs_blocks_steps_layout" AS ENUM('list', 'band');
  ALTER TABLE "programs_blocks_steps" ALTER COLUMN "layout" SET DEFAULT 'list'::"public"."enum_programs_blocks_steps_layout";
  ALTER TABLE "programs_blocks_steps" ALTER COLUMN "layout" SET DATA TYPE "public"."enum_programs_blocks_steps_layout" USING "layout"::"public"."enum_programs_blocks_steps_layout";
  ALTER TABLE "programs_blocks_stickers_items" ALTER COLUMN "sticker" SET DATA TYPE text;
  DROP TYPE "public"."enum_programs_blocks_stickers_items_sticker";
  CREATE TYPE "public"."enum_programs_blocks_stickers_items_sticker" AS ENUM('english', 'german', 'french', 'italian', 'spanish', 'russian', 'bulgarian', 'exam-prep', 'exams', 'student', 'teaching', 'professional', 'corporate', 'computer', 'farming', 'translation', 'accounting', 'customs', 'banking', 'management', 'small-business', 'office', 'sales', 'marketing', 'business-it', 'security', 'hotel', 'cooking', 'catering', 'tour-guide', 'travel', 'animation', 'plant-protection', 'floristry', 'real-estate', 'hardware-and-networks', 'word-processing', 'spreadsheets', 'presentations', 'internet-and-email', 'databases', 'web-and-graphic-design', 'specialised-software');
  ALTER TABLE "programs_blocks_stickers_items" ALTER COLUMN "sticker" SET DATA TYPE "public"."enum_programs_blocks_stickers_items_sticker" USING "sticker"::"public"."enum_programs_blocks_stickers_items_sticker";
  ALTER TABLE "programs" ALTER COLUMN "hero_sticker" SET DATA TYPE text;
  DROP TYPE "public"."enum_programs_hero_sticker";
  CREATE TYPE "public"."enum_programs_hero_sticker" AS ENUM('english', 'german', 'french', 'italian', 'spanish', 'russian', 'bulgarian', 'exam-prep', 'exams', 'student', 'teaching', 'professional', 'corporate', 'computer', 'farming', 'translation', 'accounting', 'customs', 'banking', 'management', 'small-business', 'office', 'sales', 'marketing', 'business-it', 'security', 'hotel', 'cooking', 'catering', 'tour-guide', 'travel', 'animation', 'plant-protection', 'floristry', 'real-estate', 'hardware-and-networks', 'word-processing', 'spreadsheets', 'presentations', 'internet-and-email', 'databases', 'web-and-graphic-design', 'specialised-software');
  ALTER TABLE "programs" ALTER COLUMN "hero_sticker" SET DATA TYPE "public"."enum_programs_hero_sticker" USING "hero_sticker"::"public"."enum_programs_hero_sticker";
  ALTER TABLE "_programs_v_blocks_steps" ALTER COLUMN "layout" SET DATA TYPE text;
  ALTER TABLE "_programs_v_blocks_steps" ALTER COLUMN "layout" SET DEFAULT 'list'::text;
  DROP TYPE "public"."enum__programs_v_blocks_steps_layout";
  CREATE TYPE "public"."enum__programs_v_blocks_steps_layout" AS ENUM('list', 'band');
  ALTER TABLE "_programs_v_blocks_steps" ALTER COLUMN "layout" SET DEFAULT 'list'::"public"."enum__programs_v_blocks_steps_layout";
  ALTER TABLE "_programs_v_blocks_steps" ALTER COLUMN "layout" SET DATA TYPE "public"."enum__programs_v_blocks_steps_layout" USING "layout"::"public"."enum__programs_v_blocks_steps_layout";
  ALTER TABLE "_programs_v_blocks_stickers_items" ALTER COLUMN "sticker" SET DATA TYPE text;
  DROP TYPE "public"."enum__programs_v_blocks_stickers_items_sticker";
  CREATE TYPE "public"."enum__programs_v_blocks_stickers_items_sticker" AS ENUM('english', 'german', 'french', 'italian', 'spanish', 'russian', 'bulgarian', 'exam-prep', 'exams', 'student', 'teaching', 'professional', 'corporate', 'computer', 'farming', 'translation', 'accounting', 'customs', 'banking', 'management', 'small-business', 'office', 'sales', 'marketing', 'business-it', 'security', 'hotel', 'cooking', 'catering', 'tour-guide', 'travel', 'animation', 'plant-protection', 'floristry', 'real-estate', 'hardware-and-networks', 'word-processing', 'spreadsheets', 'presentations', 'internet-and-email', 'databases', 'web-and-graphic-design', 'specialised-software');
  ALTER TABLE "_programs_v_blocks_stickers_items" ALTER COLUMN "sticker" SET DATA TYPE "public"."enum__programs_v_blocks_stickers_items_sticker" USING "sticker"::"public"."enum__programs_v_blocks_stickers_items_sticker";
  ALTER TABLE "_programs_v" ALTER COLUMN "version_hero_sticker" SET DATA TYPE text;
  DROP TYPE "public"."enum__programs_v_version_hero_sticker";
  CREATE TYPE "public"."enum__programs_v_version_hero_sticker" AS ENUM('english', 'german', 'french', 'italian', 'spanish', 'russian', 'bulgarian', 'exam-prep', 'exams', 'student', 'teaching', 'professional', 'corporate', 'computer', 'farming', 'translation', 'accounting', 'customs', 'banking', 'management', 'small-business', 'office', 'sales', 'marketing', 'business-it', 'security', 'hotel', 'cooking', 'catering', 'tour-guide', 'travel', 'animation', 'plant-protection', 'floristry', 'real-estate', 'hardware-and-networks', 'word-processing', 'spreadsheets', 'presentations', 'internet-and-email', 'databases', 'web-and-graphic-design', 'specialised-software');
  ALTER TABLE "_programs_v" ALTER COLUMN "version_hero_sticker" SET DATA TYPE "public"."enum__programs_v_version_hero_sticker" USING "version_hero_sticker"::"public"."enum__programs_v_version_hero_sticker";
  ALTER TABLE "professions" ALTER COLUMN "topic" SET DATA TYPE text;
  DROP TYPE "public"."enum_professions_topic";
  CREATE TYPE "public"."enum_professions_topic" AS ENUM('english', 'german', 'french', 'italian', 'spanish', 'russian', 'bulgarian', 'exam-prep', 'exams', 'student', 'teaching', 'professional', 'corporate', 'computer', 'farming', 'translation', 'accounting', 'customs', 'banking', 'management', 'small-business', 'office', 'sales', 'marketing', 'business-it', 'security', 'hotel', 'cooking', 'catering', 'tour-guide', 'travel', 'animation', 'plant-protection', 'floristry', 'real-estate', 'hardware-and-networks', 'word-processing', 'spreadsheets', 'presentations', 'internet-and-email', 'databases', 'web-and-graphic-design', 'specialised-software');
  ALTER TABLE "professions" ALTER COLUMN "topic" SET DATA TYPE "public"."enum_professions_topic" USING "topic"::"public"."enum_professions_topic";
  ALTER TABLE "_professions_v" ALTER COLUMN "version_topic" SET DATA TYPE text;
  DROP TYPE "public"."enum__professions_v_version_topic";
  CREATE TYPE "public"."enum__professions_v_version_topic" AS ENUM('english', 'german', 'french', 'italian', 'spanish', 'russian', 'bulgarian', 'exam-prep', 'exams', 'student', 'teaching', 'professional', 'corporate', 'computer', 'farming', 'translation', 'accounting', 'customs', 'banking', 'management', 'small-business', 'office', 'sales', 'marketing', 'business-it', 'security', 'hotel', 'cooking', 'catering', 'tour-guide', 'travel', 'animation', 'plant-protection', 'floristry', 'real-estate', 'hardware-and-networks', 'word-processing', 'spreadsheets', 'presentations', 'internet-and-email', 'databases', 'web-and-graphic-design', 'specialised-software');
  ALTER TABLE "_professions_v" ALTER COLUMN "version_topic" SET DATA TYPE "public"."enum__professions_v_version_topic" USING "version_topic"::"public"."enum__professions_v_version_topic";
  ALTER TABLE "home_programs_cards" ALTER COLUMN "sticker" SET DATA TYPE text;
  DROP TYPE "public"."enum_home_programs_cards_sticker";
  CREATE TYPE "public"."enum_home_programs_cards_sticker" AS ENUM('english', 'german', 'french', 'italian', 'spanish', 'russian', 'bulgarian', 'exam-prep', 'exams', 'student', 'teaching', 'professional', 'corporate', 'computer', 'farming', 'translation', 'accounting', 'customs', 'banking', 'management', 'small-business', 'office', 'sales', 'marketing', 'business-it', 'security', 'hotel', 'cooking', 'catering', 'tour-guide', 'travel', 'animation', 'plant-protection', 'floristry', 'real-estate', 'hardware-and-networks', 'word-processing', 'spreadsheets', 'presentations', 'internet-and-email', 'databases', 'web-and-graphic-design', 'specialised-software');
  ALTER TABLE "home_programs_cards" ALTER COLUMN "sticker" SET DATA TYPE "public"."enum_home_programs_cards_sticker" USING "sticker"::"public"."enum_home_programs_cards_sticker";
  ALTER TABLE "home" ALTER COLUMN "about_sticker" SET DATA TYPE text;
  DROP TYPE "public"."enum_home_about_sticker";
  CREATE TYPE "public"."enum_home_about_sticker" AS ENUM('english', 'german', 'french', 'italian', 'spanish', 'russian', 'bulgarian', 'exam-prep', 'exams', 'student', 'teaching', 'professional', 'corporate', 'computer', 'farming', 'translation', 'accounting', 'customs', 'banking', 'management', 'small-business', 'office', 'sales', 'marketing', 'business-it', 'security', 'hotel', 'cooking', 'catering', 'tour-guide', 'travel', 'animation', 'plant-protection', 'floristry', 'real-estate', 'hardware-and-networks', 'word-processing', 'spreadsheets', 'presentations', 'internet-and-email', 'databases', 'web-and-graphic-design', 'specialised-software');
  ALTER TABLE "home" ALTER COLUMN "about_sticker" SET DATA TYPE "public"."enum_home_about_sticker" USING "about_sticker"::"public"."enum_home_about_sticker";
  ALTER TABLE "teacher_programmes_locales" ADD COLUMN "theme" varchar;
  ALTER TABLE "_teacher_programmes_v_locales" ADD COLUMN "version_theme" varchar;
  ALTER TABLE "programs_blocks_rich_text" DROP COLUMN "sticker";
  ALTER TABLE "_programs_v_blocks_rich_text" DROP COLUMN "sticker";
  DROP TYPE "public"."enum_programs_blocks_rich_text_sticker";
  DROP TYPE "public"."enum__programs_v_blocks_rich_text_sticker";`)
}
