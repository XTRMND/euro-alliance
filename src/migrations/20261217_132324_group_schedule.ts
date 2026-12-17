import { randomBytes } from 'node:crypto'
import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

// A group's «Учебни дни» and «Учебни часове» become a timetable (v0.91.0): rows of days, from, to
// and the class hours a day. The old texts are read here with this file's own copy of the
// reading (src/lib/group-schedule.ts may change later; a migration must not); a text it can't
// read is logged and left out, never guessed. The admin's title of a group («4 октомври 2026 ·
// пн и ср или вт и чт, 18:00–20:50 · Седмични групи») is built from the timetable on save; here
// the old days in it are swapped for the new words.

const weekdays = ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'] as const
type Weekday = (typeof weekdays)[number]
type Row = { days: Weekday[]; from: string | null; to: string | null; academicHours: number | null }

const dayNames: [Weekday, RegExp][] = [
  ['mon', /^(понеделник|пн)/],
  ['tue', /^(вторник|вт)/],
  ['wed', /^(сряда|ср)/],
  ['thu', /^(четвъртък|чт)/],
  ['fri', /^(петък|пт)/],
  ['sat', /^(събот|сб)/],
  ['sun', /^(недел|нд)/],
]

function readDays(text: string): Weekday[] {
  const days: Weekday[] = []
  let range = false
  for (const word of text.toLowerCase().match(/[\p{L}]+/gu) ?? []) {
    if (word === 'до' && days.length) {
      range = true
      continue
    }
    const day = dayNames.find(([, name]) => name.test(word))?.[0]
    if (!day) continue
    if (range) {
      const from = weekdays.indexOf(days.at(-1)!)
      days.push(...weekdays.slice(from + 1, weekdays.indexOf(day) + 1))
      range = false
    } else days.push(day)
  }
  return [...new Set(days)]
}

function readSchedule(days: string | null, hours: string | null): Row[] | null {
  const time = (hours ?? '').match(/(\d{1,2})[.:](\d{2})\s*(?:-|–|—|до)\s*(\d{1,2})[.:](\d{2})/)
  const pad = (hour: string, minute: string) => `${hour.padStart(2, '0')}:${minute}`
  const academic = Number(`${days ?? ''} ${hours ?? ''}`.match(/по\s*(\d+)\s*уч/i)?.[1] ?? NaN)
  const rows = (days ?? '')
    .split(/\s*\/\s*|\s+или\s+/)
    .map(readDays)
    .filter((found) => found.length)
    .map((found) => ({
      days: found,
      from: time ? pad(time[1]!, time[2]!) : null,
      to: time ? pad(time[3]!, time[4]!) : null,
      academicHours: Number.isInteger(academic) ? academic : null,
    }))
  return rows.length ? rows : null
}

// The admin's words, as src/lib/group-schedule.ts had them on 17.12.2026.
const short: Record<Weekday, string> = {
  mon: 'пн',
  tue: 'вт',
  wed: 'ср',
  thu: 'чт',
  fri: 'пт',
  sat: 'сб',
  sun: 'нд',
}
const clock = (time: string) => time.replace(/^0(\d)/, '$1')
const list = (items: string[]) => new Intl.ListFormat('bg', { type: 'conjunction' }).format(items)

function daysText(days: Weekday[]): string {
  const first = weekdays.indexOf(days[0]!)
  if (days.length >= 3 && days.every((day, i) => weekdays.indexOf(day) === first + i))
    return `${short[days[0]!]} до ${short[days.at(-1)!]}`
  return list(days.map((day) => short[day]))
}

function timeText(row: Row): string {
  const time = row.from ? (row.to ? `${clock(row.from)}–${clock(row.to)}` : clock(row.from)) : null
  return [time, row.academicHours ? `по ${row.academicHours} уч. ч.` : null]
    .filter(Boolean)
    .join(', ')
}

function adminText(rows: Row[]): string {
  const times = rows.map(timeText)
  if (times.every((time) => time === times[0]))
    return [rows.map((row) => daysText(row.days)).join(' или '), times[0]].filter(Boolean).join(', ')
  return rows.map((row, i) => [daysText(row.days), times[i]].filter(Boolean).join(', ')).join(' или ')
}

type Rows<T> = { rows: T[] }

export async function up({ db, payload }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   CREATE TYPE "public"."enum_groups_schedule_days" AS ENUM('mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun');
  CREATE TABLE "groups_schedule_days" (
  	"order" integer NOT NULL,
  	"parent_id" varchar NOT NULL,
  	"value" "enum_groups_schedule_days",
  	"id" serial PRIMARY KEY NOT NULL
  );
  
  CREATE TABLE "groups_schedule" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"from" varchar,
  	"to" varchar,
  	"academic_hours" numeric
  );
  
  ALTER TABLE "groups_schedule_days" ADD CONSTRAINT "groups_schedule_days_parent_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."groups_schedule"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "groups_schedule" ADD CONSTRAINT "groups_schedule_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."groups"("id") ON DELETE cascade ON UPDATE no action;
  CREATE INDEX "groups_schedule_days_order_idx" ON "groups_schedule_days" USING btree ("order");
  CREATE INDEX "groups_schedule_days_parent_idx" ON "groups_schedule_days" USING btree ("parent_id");
  CREATE INDEX "groups_schedule_order_idx" ON "groups_schedule" USING btree ("_order");
  CREATE INDEX "groups_schedule_parent_id_idx" ON "groups_schedule" USING btree ("_parent_id");
`)

  const { rows: groups } = (await db.execute(sql`
    SELECT g."id", g."hours", l."days", l."title"
    FROM "groups" g LEFT JOIN "groups_locales" l ON l."_parent_id" = g."id" AND l."_locale" = 'bg'
    WHERE g."hours" IS NOT NULL OR l."days" IS NOT NULL`)) as Rows<{
    id: number
    hours: string | null
    days: string | null
    title: string | null
  }>
  const unread: string[] = []
  for (const group of groups) {
    const rows = readSchedule(group.days, group.hours)
    if (!rows) {
      unread.push(`#${group.id} «${[group.days, group.hours].filter(Boolean).join(' ')}»`)
      continue
    }
    for (const [order, row] of rows.entries()) {
      const id = randomBytes(12).toString('hex')
      await db.execute(sql`
        INSERT INTO "groups_schedule" ("_order", "_parent_id", "id", "from", "to", "academic_hours")
        VALUES (${order + 1}, ${group.id}, ${id}, ${row.from}, ${row.to}, ${row.academicHours})`)
      for (const [dayOrder, day] of row.days.entries())
        await db.execute(sql`
          INSERT INTO "groups_schedule_days" ("order", "parent_id", "value")
          VALUES (${dayOrder + 1}, ${id}, ${day})`)
    }
    if (group.days && group.title?.includes(` · ${group.days}`))
      await db.execute(sql`
        UPDATE "groups_locales" SET "title" = ${group.title.replace(` · ${group.days}`, ` · ${adminText(rows)}`)}
        WHERE "_parent_id" = ${group.id} AND "_locale" = 'bg'`)
  }
  if (unread.length)
    payload.logger.warn(`group_schedule: not read, left out (set in the admin): ${unread.join('; ')}`)

  await db.execute(sql`
  ALTER TABLE "groups" DROP COLUMN "hours";
  ALTER TABLE "groups_locales" DROP COLUMN "days";`)
}

// Back to the two texts: the days in full («понеделник и сряда / вторник и четвъртък») and the
// first timetable's hours («18:00–20:50 по 3 уч. часа»). Titles are built again at a group's save.
export async function down({ db }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
  ALTER TABLE "groups" ADD COLUMN "hours" varchar;
  ALTER TABLE "groups_locales" ADD COLUMN "days" varchar;`)
  const full: Record<Weekday, string> = {
    mon: 'понеделник',
    tue: 'вторник',
    wed: 'сряда',
    thu: 'четвъртък',
    fri: 'петък',
    sat: 'събота',
    sun: 'неделя',
  }
  const { rows } = (await db.execute(sql`
    SELECT s."_parent_id" AS "group", s."id", s."from", s."to", s."academic_hours" AS "academicHours",
      array_agg(d."value"::text ORDER BY d."order") AS "days"
    FROM "groups_schedule" s JOIN "groups_schedule_days" d ON d."parent_id" = s."id"
    GROUP BY s."_parent_id", s."id", s."_order" ORDER BY s."_parent_id", s."_order"`)) as Rows<{
    group: number
    from: string | null
    to: string | null
    academicHours: string | null
    days: Weekday[]
  }>
  const byGroup = new Map<number, typeof rows>()
  for (const row of rows) byGroup.set(row.group, [...(byGroup.get(row.group) ?? []), row])
  for (const [group, schedule] of byGroup) {
    const days = schedule.map((row) => list(row.days.map((day) => full[day]))).join(' / ')
    const first = schedule[0]!
    const hours =
      [
        first.from && first.to ? `${first.from}–${first.to}` : first.from,
        first.academicHours ? `по ${Number(first.academicHours)} уч. часа` : null,
      ]
        .filter(Boolean)
        .join(' ') || null
    await db.execute(sql`UPDATE "groups" SET "hours" = ${hours} WHERE "id" = ${group}`)
    await db.execute(
      sql`UPDATE "groups_locales" SET "days" = ${days} WHERE "_parent_id" = ${group} AND "_locale" = 'bg'`,
    )
  }
  await db.execute(sql`
  DROP TABLE "groups_schedule_days" CASCADE;
  DROP TABLE "groups_schedule" CASCADE;
  DROP TYPE "public"."enum_groups_schedule_days";`)
}
