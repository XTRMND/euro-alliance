import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

// «Изпит за валидиране», a third kind of «Изпит или сертификат» (the client, 16.12.2026).
// up: only adds the value, to the records' enum and their versions'. No row gets it here: Postgres
//     doesn't use a new enum value in the transaction that added it.
// down: the records and versions that have it go back to the default, «Международен сертификат»,
//     before the enums are rebuilt without it. Which ones they were isn't kept.

export async function up({ db }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   ALTER TYPE "public"."enum_certificates_kind" ADD VALUE 'validation';
  ALTER TYPE "public"."enum__certificates_v_version_kind" ADD VALUE 'validation';`)
}

export async function down({ db }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   UPDATE "certificates" SET "kind" = 'international' WHERE "kind" = 'validation';
  UPDATE "_certificates_v" SET "version_kind" = 'international' WHERE "version_kind" = 'validation';
  ALTER TABLE "certificates" ALTER COLUMN "kind" SET DATA TYPE text;
  ALTER TABLE "certificates" ALTER COLUMN "kind" SET DEFAULT 'international'::text;
  DROP TYPE "public"."enum_certificates_kind";
  CREATE TYPE "public"."enum_certificates_kind" AS ENUM('international', 'state');
  ALTER TABLE "certificates" ALTER COLUMN "kind" SET DEFAULT 'international'::"public"."enum_certificates_kind";
  ALTER TABLE "certificates" ALTER COLUMN "kind" SET DATA TYPE "public"."enum_certificates_kind" USING "kind"::"public"."enum_certificates_kind";
  ALTER TABLE "_certificates_v" ALTER COLUMN "version_kind" SET DATA TYPE text;
  ALTER TABLE "_certificates_v" ALTER COLUMN "version_kind" SET DEFAULT 'international'::text;
  DROP TYPE "public"."enum__certificates_v_version_kind";
  CREATE TYPE "public"."enum__certificates_v_version_kind" AS ENUM('international', 'state');
  ALTER TABLE "_certificates_v" ALTER COLUMN "version_kind" SET DEFAULT 'international'::"public"."enum__certificates_v_version_kind";
  ALTER TABLE "_certificates_v" ALTER COLUMN "version_kind" SET DATA TYPE "public"."enum__certificates_v_version_kind" USING "version_kind"::"public"."enum__certificates_v_version_kind";`)
}
