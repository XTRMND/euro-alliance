# Seeding staging

How the staging database gets the site's content: the base seed (company facts, offices, programme pages, the ЦПО and teachers' lists, funded projects, licence scans, the privacy and cookie policies from Figma) and the old site's content (204 articles with their chosen covers, the 35 approved courses with their groups, the language pages, the translation languages, the old «Проекти» page's funded projects with their documents).

Two steps:

| Step | Where | What |
|---|---|---|
| `pnpm seed:scrape` | locally | Crawls euro-alliance.net (one request a second) and writes the fixtures to `seed/`: JSON, plus the documents the news and the old «Проекти» page link to and the projects' logo strips in `seed/media/` (only its top-level files are rewritten: `seed/media/covers/` stays). Committed, so the box never reaches the old site. `--cached` re-extracts from the last crawl in `scripts/import/out/`. |
| `pnpm seed:staging` | the staging box | Reads `seed/` and writes through Payload's Local API (the upload hooks make the photo tints). Refuses to run unless `SEED_TARGET=staging`, refuses with `NODE_ENV=production` or `ALLOW_INDEXING=true`. `--dry-run` prints every write it would make and writes nothing. |

Safe to run again: each record is matched on a natural key (news on `legacyUrl`, courses on `slug`, their groups on the old entry's `legacyUrl`, a group's price on its group, professions on `code`, media on `filename`, a document's old address on its `from`, the rest on their title or name) and updated only when the fixture differs. The base seed only fills in what's missing, as on every start of the app. A cover chosen in the admin is kept. Admin users aren't touched. **A record a person has edited in the admin is never overwritten** (news, courses, groups, prices, language pages, textbook systems, certificates: `src/hooks/admin-edits.ts` dates every change made by a signed-in user, and the seed leaves such a record as it is). Where the old site says otherwise, the report lists it under «Edited in the admin, so kept as edited»; update it by hand if the old site's version should win. The base seed's content is only ever filled in. Nothing is invented: what the sources don't give stays empty and is listed in the report at the end of the run, after the counts per collection.

The repository is public, so documents with personal data stay out of `seed/`: the children's contest results lists (`scripts/seed/withheld.json`, the user's decision of 09.11.2026), and any document whose link reads as results or prize winners. Their links are removed from the article; the report lists them.

## Before the production copy

The app's base seed alone does not populate the archive or its redirects. Back up staging and run the dry run below before applying the import. Review records that the seed protects because someone edited them in the admin. Check that the summer English article links to the course ending in `-b1`, that `/Courses/65/…` leads to `/courses/angliyski-ezik-a2-b2`, and that article 214 opens with its cover. Recheck recent additions on the old site before copying both the staging database and media to production.

After the copy, replay the addresses in `scripts/import/legacy-urls.json` and the old PDF links against the release. Verify the public robots rules, sitemap, canonicals, CMS exclusions and www redirects at the edge after switching DNS. Submit the apex sitemap in Search Console.

## On the staging box

Staging is on the VPS (`deploy/README.md`): `/opt/euro-alliance-staging`, the containers `staging-site` and `staging-postgres`, the media volume `euro-alliance-staging_media`. The site's image has no CLI and the VPS never builds, so the seed has its own image, built by CI from `main`:

1. Once the merge is deployed (CI green on `main`), run **Actions → Seed image → Run workflow** on `main` (or `gh workflow run seed-image.yml --ref main`). It pushes `musev/eac:seed-staging` (about 1.9 GB) to Docker Hub.
2. On the VPS, as root (`ssh root@185.123.188.101`, or log in as yourself and `sudo -i`): the Docker Hub login that pulls the private `musev/eac` is root's, and the backups go to `/root/backups`. Paste the block in one go. `seed` and `STAMP` live only in that shell: after a reconnect, paste it again with `STAMP` set to the backup's stamp.

```sh
cd /opt/euro-alliance-staging
docker pull musev/eac:seed-staging
STAMP=$(date +%Y%m%d-%H%M)
mkdir -p /root/backups

# The database and secret the running site uses, and nothing else from its environment (no job
# queues, no email). Memory capped: the VPS's 2 GB are shared with the CRM.
seed() {
  DATABASE_URL="$(docker exec staging-site printenv DATABASE_URL)" \
  PAYLOAD_SECRET="$(docker exec staging-site printenv PAYLOAD_SECRET)" \
  docker run --rm --memory 1g --network euro-alliance-staging_default \
    -e DATABASE_URL -e PAYLOAD_SECRET -e SEED_TARGET=staging \
    -v euro-alliance-staging_media:/app/media \
    musev/eac:seed-staging pnpm seed:staging "$@"
}
```

### 1. Back up

The database, and the media volume (the seed adds files to it).

```sh
docker exec staging-postgres pg_dump -U euro_alliance -d euro_alliance -Fc > /root/backups/staging-$STAMP.dump
docker exec -i staging-postgres pg_restore -l < /root/backups/staging-$STAMP.dump | head -5   # a readable archive
docker run --rm -v euro-alliance-staging_media:/media:ro -v /root/backups:/backup alpine \
  tar czf /backup/staging-media-$STAMP.tgz -C /media .
ls -lh /root/backups/*$STAMP*
docker exec staging-postgres psql -U euro_alliance -d euro_alliance -Atc "select count(*) from users"   # note it
```

### 2. Dry run

```sh
seed --dry-run 2>&1 | tee /root/backups/seed-dry-run-$STAMP.log
```

If it refuses with «the database is missing … migration(s)», staging-site hasn't started on this version yet: the site applies migrations when it starts (`src/instrumentation.ts`), and the seed never does. `docker restart staging-site`, wait until `docker ps` shows it `healthy`, and run it again.

Check the first line names the database `db:5432/euro_alliance`, then read «Would write (N)» and the counts. On one seeded before, only what changed. On an empty database it's over 400 writes, and the count runs a few higher than the real run: a dry run can't see what it would have created earlier in the same run, such as a textbook system two pages share.

### 3. Run

```sh
seed 2>&1 | tee /root/backups/seed-$STAMP.log
# The site caches its CMS reads (src/lib/cms.ts) and the seed can't reach that cache: clear it.
docker exec staging-site rm -rf /app/.next/cache/fetch-cache && docker restart staging-site
```

### 4. Check

```sh
seed --dry-run 2>&1 | grep '^Would write'      # «Would write (0)»: a second run changes nothing
docker exec staging-postgres psql -U euro_alliance -d euro_alliance -c "
  select (select count(*) from news) as news,
         (select count(*) from courses) as courses,
         (select count(*) from professions) as professions,
         (select count(*) from teacher_programmes) as teacher_programmes,
         (select count(*) from offices) as offices,
         (select count(*) from legal_pages) as legal_pages,
         (select count(*) from funded_projects) as funded_projects,
         (select count(*) from users) as users;
  select legacy_url, count(*) from news group by 1 having count(*) > 1;"
```

Expected: 204 news, 35 courses, 20 professions, 29 teacher programmes, 3 offices, 2 legal pages and 6 funded projects (more only where the client has added their own), the same number of users as in step 1, and no duplicate rows. Then open on https://staging.euro-alliance.net: `/news` and an article with a cover (Ден на народните будители), `/courses` and a course page, `/professional-education/professions-and-specialty`, `/professional-education/pedagogical-specialists`, `/translations` (the translation languages), `/language-education/language-education-for-students/german-language`, `/about-us/personal-data-gdpr`, `/cookies` and `/about-us/projects` (four «Приключили проекти», each with «Повече за проекта»).

The report at the end of `seed-$STAMP.log` lists what's missing or estimated, for the client.

### Undo

The database restore was tried on a test database (09.11.2026); the media restore (the `find … -delete` line) wasn't run. Check the volume name before running it.

```sh
docker stop staging-site
docker exec -i staging-postgres pg_restore -U euro_alliance -d euro_alliance --clean --if-exists --single-transaction < /root/backups/staging-$STAMP.dump
docker run --rm -v euro-alliance-staging_media:/media -v /root/backups:/backup alpine \
  sh -c "find /media -mindepth 1 -delete && tar xzf /backup/staging-media-$STAMP.tgz -C /media"
docker start staging-site && docker exec staging-site rm -rf /app/.next/cache/fetch-cache && docker restart staging-site
```

## Refreshing the fixtures

Locally: `pnpm seed:scrape` (about 7 minutes), then `git diff --stat seed/`. New old-site entries (a news article, a dated course) come in as they are. A dated course that the approved list (`scripts/import/courses.json`) doesn't take in is listed in the report, not imported. Commit `seed/` on a branch, open a PR (with its version, `docs/git-workflow.md` § 6), and run the steps above once it's merged and deployed.

## A profession's courses

- The farmers' two courses are linked to their profession (081105, II степен, «Част от професията») and project, with their hours and the ten subjects (`scripts/seed/profession-courses.ts`).
- *(v0.43.0)* The 150 h course's page is the one course page with frames (577:5834 / 579:5406): its highlighted phrase («растителната защита») and its notebook («За курса») are Figma's copy; its participants («земеделски стопани и наети в стопанствата») are in the course fixture (`scripts/import/course-pages.json`, with the source). The description, «Включено» and «Документ» stay the old site's text. The 50 h course has no such copy yet. Like every course, one edited in the admin is reported, not overwritten.
- The base seed gives the farmers' project its line under the courses' price (`professionPage.priceNote`, Figma 577:5910), on an empty database or while the project has none.

## Funded projects

Since v0.38.0 (Trello #37) the seed's last step reads the old «Проекти» page (`seed/funded-projects.json`, made by `pnpm seed:scrape` from the crawl with `scripts/import/funded-projects.json`, which says which section is which project and what Figma's card gives each):

- **The four finished projects** (BG06RDNP001-1.001-0031, Sub-measure 1.1, the two COVID-19 grants) are created as published, «Приключил», with Figma's card facts (567:5626, 567:5694, 567:5741, 567:5784), the old page's text as their description, its funding statement and disclaimer, its documents and its logo strip (byte for byte from the crawl, a `logo` upload). BG06RDNP001-1.001-0031's two procurement notices are in its description under their own headings, their documents titled with the notice's date.
- **The two current projects** (ПКИП, farmers) get the old page's description and disclaimer where those are empty.
- A project is matched on its title. Funded projects aren't dated by `admin-edits`, so the seed only ever fills an empty field and never overwrites one: a description the client has written stays.
- **The documents' old addresses** (`/application/site/_assets/….pdf`, the news' and the projects', 18 in all) get a `redirects` record each, to the file's address in media, so an old link or a search result lands on the PDF in one 301.

The report lists the lines left out (an enrolment form's link for a project that has ended) and a project the old page shows without a logo strip.

## News covers

The old news get covers since v0.28.0 (Trello #13; the user, 23.11.2026, replacing the «text only» decision of 02.11). Each of the old site's 165 distinct covers was looked at (`scripts/import/news-cover-choices.json`):

- **The client's own** (event photos, project materials, their greeting cards and posters; 73 articles): taken as the cover. The files aren't in the repository, which is public, and some show children: `pnpm seed:staging` downloads each from euro-alliance.net when it runs (one request a second, about a minute and a half the first time) and checks it against the sha256 in `seed/news-covers.json`. So the seed's container needs to reach the old site, and after the cut-over these covers can only come from a database that already has them. A file that can't be fetched or doesn't match is reported, and its article stays without a cover.
- **Stock photos, clip art and other organisations' logos** (119 articles): replaced by a free Unsplash photo picked for the article's theme (`scripts/import/news-cover-photos.json`, 22 photos for 19 themes, committed in `seed/media/covers/`).
- **Without a cover** (4): two official EU logo strips and two pictures too small for a card. Figma's seven covers stay as they are.

An article that already has a cover, or that someone has edited in the admin, is never touched, and a second run downloads nothing. Posters and greeting cards are marked «Има текст в изображението», so they stay out of the article banner. Alt texts are drafts (`altReviewed: false`).

After a new crawl (`pnpm import:inventory`, `pnpm import:images`): look at any new cover, add it to `news-cover-choices.json`, then `pnpm import:news-covers` rewrites `seed/news-covers.json`.

Not done: the 11 pictures inside the texts of 5 articles (no design for a picture in an article's text).

`pnpm import:covers` applies the local photo picker's choices (`scripts/import/out/photo-decisions.json`). It's local only: staging is shown without them (02.11.2026).
