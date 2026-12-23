# Content import and redirects

How to bring the current site's courses, news and pages into Payload, the proposed URL scheme, and the 301 map from the old URLs.

## 1. Ground rules

- **Only official content.** Import what is on euro-alliance.net; never fill gaps. Anything missing or doubtful goes into the import report (§ 3.6) for the user to ask the client.
- **Don't import what the brief replaces:**
  - the old privacy page (it says the site uses no cookies; the new approved privacy and cookie texts replace it);
  - «20 години» wording (use «от 1999 г.»);
  - translation prices per topic (dropped).
- **Photos:** every image in the approved Figma file is used in its slot. Old news take the client's own cover where it is their picture (downloaded by the staging seed and checked against a recorded sha256), a free Unsplash photo where the old cover was stock, and Figma's seven covers stay (v0.28.0, `docs/seeding.md` § News covers; `docs/decisions.md`). Pictures inside article texts aren't imported.
- **Be polite to their server:** one request per second, an identifying user agent, respect `robots.txt`. The site is small (the baseline crawl found 120 pages and 1473 images).
- The import is code in `scripts/import/` and `scripts/seed/`: `pnpm seed:scrape` extracts the old site into fixtures committed in `seed/`, and `pnpm seed:staging` loads them (`docs/seeding.md`). It is idempotent: re-running it updates records (matched on `legacyUrl`, a slug or another natural key) only where they differ, instead of duplicating them.

## 2. Timing

Page PRs (8–19) seed only the content shown in the approved Figma file, so each page can be checked against its screenshot. PR 21 runs the full import (all courses, all news, all pages) on top.

## 3. Pipeline

### 3.1 Inventory

Crawl from the homepage and `sitemap.xml` (if present). Write `scripts/import/out/inventory.json` with, per URL: status, final URL after redirects, page type (guessed from the URL pattern, § 5), `<title>`, H1, meta description, outgoing internal links, and images (src, alt, size). Compare the page count with the baseline (120); explain any difference in the PR.

### 3.2 Extract

One extractor per page type, using `cheerio` on the fetched HTML (Playwright only if a page needs JavaScript to render content):

| Old page type | Goes to |
|---|---|
| Language education for adults / students, per language | Programs (`type: language`) + Courses |
| Language certificates, entry-level tests | Certificates + the relevant Programs sections |
| Vouchers | Programs (`type: vouchers`) |
| Professions and specialty | Programs (`type: vocational`) + Professions |
| Pedagogical specialists | Programs (`type: teachers`) + Teacher programmes |
| Training for farmers | Programs (`type: farmers`) + Funded projects |
| Computer education | Programs (`type: computer`) |
| Document translations | Programs (`type: translations`): its «Езици» list (`translationLanguages`) |
| About: history, standards, documents | About sections, Documents (team, online education and learning have no section on the new About page, Trello #35) |
| About: projects | Funded projects (the Projects page, `/about-us/projects`) |
| News listing and articles | News |

### 3.3 Transform

- HTML → Payload Lexical rich text. Strip inline styles, fonts, empty paragraphs and layout tables.
- News bodies: keep the heading structure and make section headings H2 (they feed the contents rail). Never more than one H1; the title is the H1. The old site set nearly every line in `<h3>`, so a short one becomes an H2 only when it reads as a heading: alone, with text after it, not ending like a sentence, without a link. Lines typed with a list mark, and two or more short lines after a line ending in «:», become a bullet list; the rest are paragraphs (`settleHeadings` in `scripts/import/html-to-lexical.ts`, v0.81.0).
- Normalise typography: Bulgarian quotation marks „…“, non-breaking spaces in numbers («175 958») and before «г.» / «лв».
- Dates → ISO. Phone numbers → `+359 …` format as in `CLAUDE.md`.
- **Prices:** course prices in лв become euro at 1.95583, rounded to the nearest 5 €; prices already in euro stay as written (the user, 02.11.2026). The report lists every converted price. Funded projects' amounts stay as written.
- Slugs from titles via `src/lib/slug.ts` (§ 4).

### 3.4 Images

- `pnpm import:images` downloads every image the crawl found once (one request a second, cached in `out/files/`), sorts it by use (news cover, inside an article's text, course, page, site chrome) and writes `out/images.json` and a contact sheet, `out/contact-sheet/index.html`.
- Since v0.28.0 the old news' covers are imported: `pnpm import:news-covers` records the choice per article (`news-cover-choices.json`, `news-cover-photos.json`), and `pnpm seed:staging` applies it (`docs/seeding.md` § News covers). The scans, EU logo strips and partner logos the design uses are already seeded, from the same files.
- The seven covers Figma shows for real articles (`figma-covers.json`, the images in `figma-covers/`) stay on their articles.
- `pnpm import:covers` (local only: staging is shown without them, 02.11.2026) applies the user's picks from the local photo picker, `out/photo-decisions.json` (the old cover, an Unsplash photo, or none): originals by content hash, Unsplash photos from `in/unsplash/` by the photo id in the file name, with the photographer in «Автор». A kept original with text in it is marked «Има текст в изображението». Alt text: the old alt where there is one, otherwise drafted with `altReviewed: false`.

### 3.5 Load

Two steps (`docs/seeding.md` has the commands for the staging box):

- `pnpm seed:scrape`, locally: runs the inventory (§ 3.1) and extracts the news, the approved courses (`courses.json`, `course-pages.json`) with their old dated entries, the language pages (`language-pages.json`), the translation languages, the ЦПО and teachers' lists and the documents linked from the news into `seed/` (JSON, and the documents in `seed/media/`). Committed, so the box reaches the old site only for the client's own news covers (v0.28.0). It also extracts the old «Проекти» page's projects and their documents (v0.38.0). `--cached` extracts from the last crawl.
- `pnpm seed:staging`, on the box: the base seed (`src/seed`, fill-in only), then the fixtures through Payload's Local API. `--dry-run` writes nothing and prints every write it would make; it refuses to run without `SEED_TARGET=staging`. Every imported record keeps `legacyUrl` (and `legacyId` for news). Imported records are **published**: the client approved all the content (02.11.2026) and reviews it on staging. The old site's English copies (`/en/…`) aren't imported (they redirect, `docs/decisions.md`).

### 3.6 Report

`pnpm seed:staging` prints, after the counts per collection (created, updated, skipped), what's missing or estimated: courses without a level or a date, groups without a price, the estimated group ends and converted prices, news without a cover, images in article texts left out, documents the old site no longer serves, the teachers' programmes' hours and credits, the policies' dates, the old site's lists against the CMS's, and the old pages that had photos. `seed/notes.json` keeps what the extraction found.

## 4. URL scheme (agreed 31.10.2026; section paths from the old site since v0.35.0)

The section pages keep the old site's addresses, lowercase (Trello #30, the user, 04.12.2026: «just reuse the existing urls from the old site»), so the old links people have saved and search engines know open the same page. Courses and articles keep the transliterated slugs of the import, and the query values stay transliterated, following the official Bulgarian transliteration (Закон за транслитерацията): а a, б b, в v, г g, д d, е e, ж zh, з z, и i, й y, к k, л l, м m, н n, о o, п p, р r, с s, т t, у u, ф f, х h, ц ts, ч ch, ш sh, щ sht, ъ a, ь y, ю yu, я ya; «ия» at the end of a word becomes «ia». Lowercase, hyphens, no trailing slash. Every internal link is built in `src/lib/routes.ts`; route folders under `src/app/(frontend)` use the same segments, and a unit test keeps the two in sync and checks the section paths against the crawl (`scripts/import/legacy-urls.json`).

| Page | Route |
|---|---|
| Home | `/` |
| «Езици» (language courses' listing, Trello #39) | `/courses`; one tab and one language in the query, with the old listing's parameters: `auditoria=uchenitsi` / `vazrastni`, `finansirane=vaucher`, `format=onlayn`, `kategoria=izpiti-i-sertifikati`, `ezik=…`; `sortirane=tsena`, `pokazani=24` (values in `src/lib/routes.ts`). `kategoria=` of another programme redirects to that programme's page |
| «Професии» (the professions' courses' listing, Trello #39) | `/professional-education/professions-and-specialty`; `vid=bezplatni` / `tsyala-profesia` / `chast-ot-profesia`, `napravlenie={direction code}` |
| Course | `/courses/{slug}` |
| Language program | `/language-education/{audience}/{language}`, e.g. `/language-education/language-education-for-adults/english-language`, `/language-education/language-education-for-students/english-language` |
| Audiences | `language-education-for-adults`, `language-education-for-students` (the old adults' address had «educations»: fixed, the old one redirects) |
| Languages | `english-language`, `german-language`, `french-language`, `spanish-language`, `italian-language`, `bulgarian-language`, `russian-language` (the old «french-language-adults» and «Russian-language» redirect or fold) |
| Vouchers | `/vouchers` |
| Profession | `/professional-education/professions-and-specialty/{slug}`; a degree's tab in the query, `?stepen=ii` (the first degree without one) |
| Pedagogical specialists | `/professional-education/pedagogical-specialists` |
| Farmers | `/professional-education/training-for-farmers` |
| Computer courses | `/computer-education` |
| Translations | `/translations` |
| News | `/news`, article `/news/{slug}`, pages `/news?page={n}` |
| About | `/about-us`, sections as anchors (`#istoria`, `#standarti`, `#litsenzi`, `#dokumenti`, `#proekti`; final ids from the Subnav items; `#ekip` and `#elektronno-obuchenie` off the page since Trello #35) |
| Contact | `/contact-us`, topic preselected with `?tema={topic}` |
| Projects | `/about-us/projects` (the old site's /About-us/Projects, a page since Trello #37); a project's dialog in the query, `?proekt={slug}` |
| Privacy | `/about-us/personal-data-gdpr` |
| Cookies | `/cookies` (no old page) |
| Search | `/search?q=…` (no old page) |
| English (later) | `/en/…` with English slugs |

Until v0.35.0 the section pages were transliterated too (`/kursove`, `/novini`, `/ezitsi/angliyski/vazrastni`, `/profesionalno-obuchenie/profesii`, `/za-nas`, `/kontakti`, `/poveritelnost`, `/biskvitki`, `/tarsene` …). They were only on staging, never indexed: the proxy sends each, with whatever follows it, to its page now (`fromTransliterated` in `src/lib/redirects.ts`, `?stranitsa=` becoming `?page=`), and the migration `20261204_153654_old_site_urls` rewrote them where content stored them. Keep that until launch; it can go after.

## 5. 301 redirect map

The old site's addresses, from the crawl of 02.11.2026 (`scripts/import/legacy-urls.json`). Most section pages are now the same address: the old site's capitals (`/Vouchers`, `/Contact-Us`, `/Language-Education/Language-Education-For-Students/English-Language`) fold to the page with one 301, the query kept (`/News?page=12` → `/news?page=12`), a trailing slash with a 308. The rest are in the map (`src/lib/redirects.ts`) and the `redirects` collection.

### Language education

| Old | New |
|---|---|
| `/Language-Education/Language-Education-For-Students/{English,German,French,Spanish,Italian,Bulgarian}-Language`, `…/Russian-language` | the same address, lowercase (Bulgarian is the БЕЛ page) |
| `/Language-Education/Language-Educations-for-Adults/{English,German,Spanish,Italian,Bulgarian}-Language`, `…/French-Language-Adults` | `/language-education/language-education-for-adults/{language}-language` |
| `/Language-Education`, `/Language-Education/Language-Educations-for-Adults`, `/Language-Education/Language-Education-For-Students` (and `…-For-Adults`) | the language course listing (no page of their own), filtered by audience |
| `…/Language-Certificates` (both), `…/Accreditation-of-Language-Skills` | **Proposed:** `/language-education/language-education-for-adults/english-language#sertifikati` |
| `…/Entry-Level-Tests`, `…/Entry-Level-Tests-for-Adults` | **Proposed:** `/contact-us?tema=test-za-nivo` |

### Programmes, translations, about, news

| Old | New |
|---|---|
| `/Vouchers`, `/Courses`, `/Contact-Us`, `/Translations`, `/Computer-Education`, `/News`, `/About-us` | the same address, lowercase |
| `/Professional-Education/Professions-and-specialty`, `…/Pedagogical-specialists`, `…/Training-for-farmers` | the same address, lowercase |
| `/About-us/Personal-data-GDPR` | the same address, lowercase (the privacy page) |
| `/About-us/Projects` | the same address, lowercase (the Projects page, Trello #37; `/about-us#proekti` before) |
| `/Courses/{id}/{slug}` | `/courses/{new-slug}`, from the import (`redirects` collection) |
| `/Professional-Education` | **Proposed:** `/professional-education/professions-and-specialty` |
| `/Translations/Interpreting` | `/translations#ustni-prevodi` |
| `/Translations/Translations-Price`, `/Translations/Document-Translations` | `/translations` (prices dropped) |
| `/Translations/Upload-New-Translation-Document` | `/contact-us?tema=prevodi` (wizard with the translation topic and upload) |
| `/en`, `/en/…` (and `/en/en/…`) | **Proposed:** the Bulgarian page of the same address (302), until the English site exists |
| `/About-us/Our-History` | `/about-us#istoria` |
| `/About-us/Our-Team` | `/about-us` (`#ekip` until Trello #35) |
| `/About-us/Standarts` | `/about-us#standarti` |
| `/About-us/Documents` | `/about-us#dokumenti` |
| `/About-us/Online-Education` | `/about-us` (`#elektronno-obuchenie` until Trello #35) |
| `/About-us/Learning` | **Proposed:** `/about-us` |
| `/News?page={n}` | `/news?page={ceil(n/2)}` for the 68 legacy pages of three articles, with the first two going to `/news`. Lowercase `/news` keeps its own pagination. |
| `/News/{id}/{slug}` | `/news/{new-slug}`, generated per article during import into the `redirects` collection |
| `/application/site/_assets/{hash}.pdf` (the news' and the Projects page's documents) | the file in media (`/api/media/file/import-….pdf`), one `redirects` record per document from the staging seed (v0.38.0, Trello #37); any case |

### Rules

- **301**, one hop, no chains. A test fails if any redirect target itself redirects. Two redirects are answered by the page, not the proxy, with a 308: `/courses/{slug}` of a ЦПО course merged into its profession goes to the profession's page (v0.42.0), and `/courses?kategoria=` of another programme goes to that programme's page (v0.45.0).
- Match old paths **case-insensitively** and with or without a trailing slash.
- A redirect target may include a fragment (`#sertifikati`); browsers keep it.
- Unknown old URLs return the real 404 page (with search), never a redirect to the homepage. The app doesn't log them (v0.6.0); the server's access log has them.
- Static patterns are in `src/lib/redirects.ts`, per-article and manual redirects in the `redirects` collection; the proxy (`src/proxy.ts`) answers both (PR 19). Not `next.config` `redirects()`: it can't ignore case, and Next's own trailing-slash redirect would add a hop (`skipTrailingSlashRedirect` is on, the proxy drops the slash).
- A page of the new site is never a redirect source: the map's sources are checked against the pages (unit test), and the `redirects` collection refuses a «От» that is a page of the site (v0.35.0).
- **Test:** `tests/unit/redirects.test.ts` checks that every content page in `scripts/import/legacy-urls.json` has a redirect in the map or is a page now, and that no target redirects again. Requesting every old URL against the build is a launch-checklist step (`docs/pr-plan.md` § 27).
