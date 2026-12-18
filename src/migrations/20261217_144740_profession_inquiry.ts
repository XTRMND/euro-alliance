// An inquiry keeps the licensed profession the visitor chose in «Курс» after its «Запитване →»
// (v0.97.0; the user, 17.12.2026). Generated; no data to move.
import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "inquiries" ADD COLUMN "profession_id" integer;
  ALTER TABLE "inquiries" ADD CONSTRAINT "inquiries_profession_id_professions_id_fk" FOREIGN KEY ("profession_id") REFERENCES "public"."professions"("id") ON DELETE set null ON UPDATE no action;
  CREATE INDEX "inquiries_profession_idx" ON "inquiries" USING btree ("profession_id");`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "inquiries" DROP CONSTRAINT "inquiries_profession_id_professions_id_fk";
  
  DROP INDEX "inquiries_profession_idx";
  ALTER TABLE "inquiries" DROP COLUMN "profession_id";`)
}
