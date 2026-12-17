import { MigrateDownArgs, MigrateUpArgs, sql } from '@payloadcms/db-postgres'

// A profession's code is picked from НАПОО's list (v0.93.0, src/lib/napoo-list.ts): the column
// becomes an enum of the list's 193 codes and the client's unlisted 101103. A stored code outside
// it can't be cast: it's logged and cleared, for the office to pick (nothing on staging: its 20
// codes are all there). The direction follows from the code: set here from this migration's own
// copy of the list's directions, where it differs (on staging, nowhere).

const directions: Record<string, string> = {
  '011': 'Образование',
  '021': 'Изкуства',
  '022': 'Хуманитарни науки',
  '032': 'Информация и архивистика',
  '041': 'Бизнес администрация',
  '053': 'Науки за земята',
  '061': 'Информационно-комуникационни технологии',
  '071': 'Техника',
  '072': 'Добив и производствени технологии',
  '073': 'Строителство и архитектура',
  '081': 'Селско стопанство',
  '082': 'Горско стопанство',
  '084': 'Ветеринарна медицина',
  '091': 'Здравеопазване',
  '092': 'Социални услуги',
  '101': 'Персонални услуги',
  '103': 'Сигурност и отбрана',
  '104': 'Транспортни услуги',
}

type Rows<T> = { rows: T[] }

export async function up({ db, payload }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
  CREATE TYPE "public"."enum_professions_code" AS ENUM('011301', '011302', '011303', '021101', '021102', '021103', '021104', '021105', '021106', '021107', '021201', '021202', '021203', '021204', '021301', '021401', '021402', '021403', '021501', '021502', '021503', '021504', '022101', '032201', '041101', '041102', '041201', '041301', '041302', '041501', '041502', '041601', '041602', '041603', '041701', '053201', '053202', '053203', '061201', '061202', '061203', '061204', '061205', '061301', '061302', '061303', '061304', '071101', '071102', '071103', '071104', '071105', '071106', '071107', '071108', '071201', '071202', '071301', '071302', '071303', '071304', '071305', '071306', '071307', '071308', '071309', '071310', '071401', '071402', '071403', '071404', '071405', '071406', '071407', '071408', '071501', '071502', '071503', '071504', '071505', '071506', '071507', '071508', '071509', '071510', '071511', '071512', '071601', '071602', '071603', '071604', '071605', '071606', '071607', '071608', '071609', '071610', '071611', '071612', '071613', '071614', '071615', '071616', '071617', '071618', '072101', '072102', '072103', '072104', '072105', '072106', '072107', '072108', '072201', '072202', '072203', '072204', '072205', '072301', '072302', '072303', '072304', '072305', '072401', '072402', '072403', '072404', '073101', '073201', '073202', '073203', '073204', '073205', '081101', '081102', '081103', '081104', '081105', '081106', '081107', '081108', '081109', '081201', '082101', '082102', '084101', '084102', '091101', '091301', '091302', '091401', '091402', '091501', '092301', '092302', '092303', '092304', '101101', '101103', '101201', '101202', '101203', '101204', '101205', '101206', '101301', '101302', '101303', '101304', '101401', '101402', '101501', '101502', '101503', '101504', '101505', '103101', '103102', '103103', '103104', '103105', '103106', '103201', '103202', '103203', '104101', '104102', '104103', '104104', '104105', '104106', '104107', '104108', '104109');
  CREATE TYPE "public"."enum__professions_v_version_code" AS ENUM('011301', '011302', '011303', '021101', '021102', '021103', '021104', '021105', '021106', '021107', '021201', '021202', '021203', '021204', '021301', '021401', '021402', '021403', '021501', '021502', '021503', '021504', '022101', '032201', '041101', '041102', '041201', '041301', '041302', '041501', '041502', '041601', '041602', '041603', '041701', '053201', '053202', '053203', '061201', '061202', '061203', '061204', '061205', '061301', '061302', '061303', '061304', '071101', '071102', '071103', '071104', '071105', '071106', '071107', '071108', '071201', '071202', '071301', '071302', '071303', '071304', '071305', '071306', '071307', '071308', '071309', '071310', '071401', '071402', '071403', '071404', '071405', '071406', '071407', '071408', '071501', '071502', '071503', '071504', '071505', '071506', '071507', '071508', '071509', '071510', '071511', '071512', '071601', '071602', '071603', '071604', '071605', '071606', '071607', '071608', '071609', '071610', '071611', '071612', '071613', '071614', '071615', '071616', '071617', '071618', '072101', '072102', '072103', '072104', '072105', '072106', '072107', '072108', '072201', '072202', '072203', '072204', '072205', '072301', '072302', '072303', '072304', '072305', '072401', '072402', '072403', '072404', '073101', '073201', '073202', '073203', '073204', '073205', '081101', '081102', '081103', '081104', '081105', '081106', '081107', '081108', '081109', '081201', '082101', '082102', '084101', '084102', '091101', '091301', '091302', '091401', '091402', '091501', '092301', '092302', '092303', '092304', '101101', '101103', '101201', '101202', '101203', '101204', '101205', '101206', '101301', '101302', '101303', '101304', '101401', '101402', '101501', '101502', '101503', '101504', '101505', '103101', '103102', '103103', '103104', '103105', '103106', '103201', '103202', '103203', '104101', '104102', '104103', '104104', '104105', '104106', '104107', '104108', '104109');`)

  const { rows: outside } = (await db.execute(sql`
    SELECT p."id", p."code", l."name" FROM "professions" p
    LEFT JOIN "professions_locales" l ON l."_parent_id" = p."id" AND l."_locale" = 'bg'
    WHERE p."code" IS NOT NULL
      AND p."code" NOT IN (SELECT unnest(enum_range(NULL::"public"."enum_professions_code"))::text)`)) as Rows<{
    id: number
    code: string
    name: string | null
  }>
  for (const row of outside)
    payload.logger.warn(
      `napoo_list: «${row.name}» (#${row.id}) had the code ${row.code}, not in НАПОО's list: cleared, pick it in the admin.`,
    )
  await db.execute(sql`
    UPDATE "professions" SET "code" = NULL
    WHERE "code" NOT IN (SELECT unnest(enum_range(NULL::"public"."enum_professions_code"))::text)`)
  await db.execute(sql`
    UPDATE "_professions_v" SET "version_code" = NULL
    WHERE "version_code" NOT IN (SELECT unnest(enum_range(NULL::"public"."enum__professions_v_version_code"))::text)`)

  await db.execute(sql`
  ALTER TABLE "professions" ALTER COLUMN "code" SET DATA TYPE "public"."enum_professions_code" USING "code"::"public"."enum_professions_code";
  ALTER TABLE "_professions_v" ALTER COLUMN "version_code" SET DATA TYPE "public"."enum__professions_v_version_code" USING "version_code"::"public"."enum__professions_v_version_code";`)

  // The direction from the code, in the documents and their versions.
  const { rows: wrong } = (await db.execute(sql`
    SELECT p."id", p."code"::text AS "code", p."direction_code", l."direction_name"
    FROM "professions" p
    LEFT JOIN "professions_locales" l ON l."_parent_id" = p."id" AND l."_locale" = 'bg'
    WHERE p."code" IS NOT NULL`)) as Rows<{
    id: number
    code: string
    direction_code: string | null
    direction_name: string | null
  }>
  for (const row of wrong) {
    const code = row.code.slice(0, 3)
    const name = directions[code]
    if (!name || (row.direction_code === code && row.direction_name === name)) continue
    payload.logger.info(
      `napoo_list: #${row.id} ${row.code}: the direction «${row.direction_code} ${row.direction_name}» becomes «${code} ${name}».`,
    )
    await db.execute(sql`UPDATE "professions" SET "direction_code" = ${code} WHERE "id" = ${row.id}`)
    await db.execute(sql`
      UPDATE "professions_locales" SET "direction_name" = ${name}
      WHERE "_parent_id" = ${row.id} AND "_locale" = 'bg'`)
  }
  for (const [code, name] of Object.entries(directions)) {
    await db.execute(sql`
      UPDATE "_professions_v" SET "version_direction_code" = ${code}
      WHERE left("version_code"::text, 3) = ${code} AND "version_direction_code" IS DISTINCT FROM ${code}`)
    await db.execute(sql`
      UPDATE "_professions_v_locales" vl SET "version_direction_name" = ${name}
      FROM "_professions_v" v
      WHERE vl."_parent_id" = v."id" AND vl."_locale" = 'bg' AND left(v."version_code"::text, 3) = ${code}
        AND vl."version_direction_name" IS DISTINCT FROM ${name}`)
  }
}

export async function down({ db }: MigrateDownArgs): Promise<void> {
  // A code cleared on the way up stays empty.
  await db.execute(sql`
  ALTER TABLE "professions" ALTER COLUMN "code" SET DATA TYPE varchar;
  ALTER TABLE "_professions_v" ALTER COLUMN "version_code" SET DATA TYPE varchar;
  DROP TYPE "public"."enum_professions_code";
  DROP TYPE "public"."enum__professions_v_version_code";`)
}
