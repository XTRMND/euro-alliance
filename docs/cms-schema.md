# CMS schema (Payload)

Payload runs inside the Next.js app on PostgreSQL. The client edits content in Payload's admin at `/admin`. This file defines the collections, globals, access rules, image pipeline, inquiry routing and retention.

**Legend:** fields in the brief are plain. Fields marked *(proposed)* are additions this package suggests; drop them if the user disagrees.

**Rules for every collection:**

- Add each collection in the PR of the first page that needs it (`docs/pr-plan.md`), with a migration.
- Every user-facing text field is localized (`localization: { locales: ['bg', 'en'], defaultLocale: 'bg' }`). English stays empty until the client supplies it; templates fall back to Bulgarian only in development, never silently in production.
- Content that appears on a page has `slug` *(proposed)*, SEO fields (`meta.title`, `meta.description`, `meta.image`; PR 22: on Courses, News, Programs, Legal pages and the Home, About and Contact globals, each falling back to the page's own title, lead and photo; the site's default image is `site.seoImage`), and drafts + versions enabled.
- Imported documents keep `legacyUrl` *(proposed)* for the redirect map (`docs/content-import.md`).
- An empty optional field hides its element in the template. Never render a placeholder.

## 1. Users and roles

| Role | Who | Can |
|---|---|---|
| `admin` | the user | everything, including users, redirects, routing, settings |
| `editor` | client staff | create, edit and publish content; read and update inquiries; upload media |

`users`: `email`, `name`, `role` (`admin` / `editor`). No public sign-up. Payload's auth cookie is essential and httpOnly; set its expiry to at most 12 months (cookie rule, `docs/motion.md` § 7).

## 2. Access rules

| Collection | Public (site) | Editor | Admin |
|---|---|---|---|
| Content (Courses, Programs, News, Professions, Teacher programmes, Textbook systems, Certificates, Offices, Funded projects, Documents, Team, Legal pages) | read **published** only | create, read, update, publish; delete with confirmation | all |
| `media` | read | create, update | all |
| `inquiries` | none (created only by the wizard's form, `POST /api/inquiry` (v0.97.14), never through Payload's REST/GraphQL API) | read, update `status` and notes | all |
| `notify-requests` *(v0.66.0, Trello #55)* | none (created only by the «Уведоми ме» form's server action; `create` is closed to every API, staff included) | read; update `status` only (`waiting` / `notified`) | the same, and delete. Fields: `email`, `course` or `program`, `targetKey` (hidden: with `email` the unique pair), `consentAt`, `consentVersion`. Deleted by the nightly retention a year after it was left, or once notified |
| `inquiryFiles` | **none**; never served publicly | read (download through an authenticated route) | all |
| `redirects` | none (used by the server) | read | all |
| `users` | none | read self, update self | all |
| Globals | read | update (except `inquiryRouting`) | all |

Disable GraphQL if nothing uses it. Lock down the REST API to what the site needs.

## 3. Collections

### Courses

| Field | Type | Notes |
|---|---|---|
| `title` | text, required | |
| `slug` | text, unique | *(proposed)* transliterated from the title (`src/lib/slug.ts`) |
| `topic` | select, required | Language or topic. **Drives the sticker.** Values = the course stickers of set 50:274 (`courseTopics` in `src/lib/courses.ts`; the hero and contact art aren't offered). |
| `category` | select, required | *(v0.5.0, `docs/admin-redesign.md` decision 4)* The programme branch the course sits under in the admin: languages, vocational, teachers, farmers, computer. The public listing's «Категория» filter (116:1190) keeps its seven options: a course with `voucherEligible` is listed under «Обучение с ваучери», one with `examPrep` under «Изпити и сертификати», the rest under their branch (`listingCategory`, `src/lib/courses.ts`). |
| `examPrep` | checkbox | *(v0.5.0)* «Подготовка за изпит»: the old `exams` category. |
| `availability` | select: running / paused / hidden, default running | *(v0.33.0, Trello #28)* «Провежда се», apart from publishing, in the sidebar and the admin list's rows. «Скрий…» opens a dialog with both ways (the user, 04.12.2026): **paused** («Остави страницата с бележка»): out of every list, the search and the sitemap, its groups and prices not read, the page stays with «В момента не се провежда», «Уведоми ме за следващия курс» and `noindex`; **hidden** («Скрий напълно»): read access as if unpublished (a 404, its old addresses and nav links drop out), still published in the admin. Applied at once through `POST /api/courses/:id/availability` (`src/lib/set-availability.ts`), which keeps a draft in progress as the latest version. The dashboard's «започват скоро» counts running courses only. *(v0.44.0)* A profession's switch applies to its courses too, computed on read (`src/lib/profession-availability.ts`): the stricter of the two; the course's own value isn't changed, so turning the profession back on restores it. |
| `language` | select | *(PR 8)* The «Език» filter group; the 7 languages |
| `audience` | select | Students / adults / companies (the «Аудитория» filter group, 116:1190) |
| `audienceNote` | text, optional | *(PR 8)* Shown after the audience on the card («Ученици 12 клас»); alone as the ticket's «Участници» on a course without an audience («земеделски стопани и наети в стопанствата»). 60 characters since v0.43.0 (was 40) |
| `cardTag` | select, optional | *(PR 8; a choice since v0.89.0)* The card's second tag: «Групово и индивидуално», «Валидиране», or «N програми · 1–3 кредита» with N the published teachers' programmes; empty: «С ваучер» for a voucher course, else the format. Its words are `courses.cardTag.*`; a new tag is a new option |
| `levelFrom`, `levelTo` | select, optional | *(v0.89.0; was `level`, text)* The level bubble, «A1–B1» or «B2»: P2–P4, S1–S3, A1–C2 and 1–12, only 1–12 under «Клас»; «до» above «от» and of the same kind. Empty → no bubble |
| `format` | select | In person / online (the «Формат» filter group): the usual format; each group may have its own |
| `description` | textarea | *(PR 10)* The course page lead |
| `duration` | text | *(PR 10)* Хорариум, for the whole course |
| `levelName`, `program`, `document`, `included` | text | *(PR 10)* Какво получавате |
| `levelUnit` | select: level / grade | *(02.11.2026)* The word under the bubble: «НИВО», or «КЛАС» for exam preparation by school year («11–12») |
| `entryLevel` | select, optional | *(v0.89.0; was text)* «Входно ниво»: A1–C2 («Да, B1 или по-високо» in the wizard), or «Според входния тест» («Да», as when empty) |
| `originalTitle` | text, read-only | *(PR 21)* The old site's title, before audience and format words went to the tags |
| `groups` | join → Groups | *(v0.3.0, `docs/admin-redesign.md` decision 5)* The dates belong to groups, records of the **Groups** collection (`src/collections/Groups.ts`), listed on the course by a join on their `course`: `course` (required), `name` (optional, «Съботни групи»), `start` (required), `end`, `seats`, `schedule` (v0.91.0; was the texts `days` and `hours`: rows of `days`, a select of weekdays, `from` and `to` as «18:00», and `academicHours` a day; a second row is an alternative, «пн и ср или вт и чт»), `format`, `office` (relation to Offices), `legacyUrl` (an old /Courses/N address, redirected to the course), its price is a record of Prices (below). `title` is filled in on save: start date, timetable and name («4 октомври 2026 · сб, 9:00–12:00 · Съботни групи»). No drafts: a group is visible to visitors while its course is published, and is deleted with its course. A group starting today or later is upcoming; one that has started is running until its `end` (none is guessed); one past its end is over. The course's state comes from its groups (`src/lib/course-state.ts`); the site reads them in one query and attaches them as a list (`SiteCourse`, `src/lib/course-query.ts`). |
| `prices` | join → Prices | *(v0.4.0, `docs/admin-redesign.md` decision 6)* Prices are records of the **Prices** collection (`src/collections/Prices.ts`, the «Цени» screen): `course` (required), `group` (optional), `price` (required) with `currency` (EUR default; **never convert imported лв prices silently**), `regularPrice` (above `price`: a promotion, struck through), `label` (the chip: «Промоция», «Базова цена», «за целия курс»), `note` (a line under the price). At most one base price per course (no group) and one price per group: a validation hook and two unique indexes. The site shows the group's price, or else the course's base price, through one resolver (`resolvePrice`, `src/lib/price.ts`); without either it shows «Попитайте». Visible to visitors while the course is published; deleted with its group or course. |
| `seats` | number, optional | |
| `voucherEligible` | checkbox | Voucher flag |
| `relatedProgram` | relationship → Programs | |
| `legacyUrl` | text | *(proposed)* |
| `profession`, `scope`, `degree`, `fundedProject` | relationship → Professions; select whole / part; select I–IV; relationship → Funded projects | *(v0.40.0, Trello #27)* The «Професия» block of «Съдържание», shown for the vocational and farmers' courses only (`hasProfession`, `src/lib/professions.ts`; `src/fields/profession-course.ts`). `scope` is two radio cards (`ScopeField`): «Цяла професия» (a state exam, «Свидетелство») or «Част от професията» («Удостоверение»); choosing one fills in `document` while it's empty or still the other scope's default (`scopeDocuments`), and it stays editable (the farmers' 150 h course is a part). `degree` offers only the profession's degrees (`DegreeField`) and is picked by itself when there's one. Validation: profession, scope and degree are required, and the degree must be one of the profession's. *(v0.42.0)* The exception for a course brought from the old site without a profession is gone with the 20 old ЦПО courses (Professions, below). `fundedProject` (optional) shows the project's funding on the course page. |
| `formNumber` | text | *(v0.40.0)* «Образец» beside `document`: the МОН form number («3-37»), profession courses only. |
| `hours` | group: `total`, `theory`, `practice`, `days` (numbers) | *(v0.40.0)* «Учебна програма», a tab for the profession courses only. A whole-profession course can't be shorter than its degree's `fullHours`. Under it the form shows the whole profession's hours and warns, without refusing, when the subjects or theory and practice don't add up to the total (`HoursCheck`). `days` are the teaching days («за 19 дни»), for the profession page's «19 дни, присъствено обучение». For these courses `duration` shows only while it has text. |
| `subjects` | array: `name`, `hours` (optional) | *(v0.40.0)* The конспект, in order; the total is computed, never typed. |
| `longText` | rich text | *(v0.40.0)* «За курса»: the course page's notebook (Long text / Notebook, 592:409). |

**Course states** (board 126:1940): derive each state from `startDate`, `seats` and `_status`. Write the derivation in `lib/course-state.ts` with unit tests, and list the rules in the PR so the user can confirm them.

### Programs

Built in PR 12 (`src/collections/Programs.ts`, blocks in `src/blocks/index.ts`). Drafts and versions as for Courses.

| Field | Type | Notes |
|---|---|---|
| `title`, `slug` | text | `title` is the browser title |
| `type` | select, required | `language` / `vocational` / `vouchers` / `teachers` / `farmers` / `computer` / `translations` (the translation agency's page, /prevodi, PR 14) |
| `language`, `audience` | select | For `language` only: the 7 languages; adults / students. One page per language and audience (a hook rejects a second one); no Russian for adults. The page lives at `/ezitsi/<language>/<audience>` (`routes.languageProgram`), and the pair feeds Audience tabs (129:321). Every other type has one page (a hook rejects a second one) at its route: `/vouchers`, `/professional-education/professions-and-specialty` … |
| `hero` | group | `kicker`, `heading`, `highlight` (part of the heading; on the course-page hero it sits on its own line unless `highlightBreak` is off, as on Translations), `lead`, `ctas` (up to 2 × { label, destination or anchor }: an anchor links a section of the page), `sticker` and `countBubble` { value, label } (course-page hero only) |
| `upcoming` | group | «Курсове по …» (renamed from «Предстоящи курсове», 02.11.2026): every course of the program with its state (`src/lib/programs.ts`): a language page lists its language and audience, the vouchers page the courses payable with a voucher (`voucherEligible`), every other page its course category. `linkScope`: the link goes to the program's courses in the listing, or to all language courses («Всички езикови курсове» on Bulgarian). Hidden without a heading or without courses. `lead` (v0.61.0): a line under the heading. The computer courses' page (Trello #51) lists every published course of its branch (stored `category`, so its voucher courses too), with or without a group; since v0.63.0 (Trello #56) as the site's Course cards under the lead, with the dashed «Не намирате подходящ курс?» card filling what they leave of a row of four. «Педагогически специалисти» has Course cards too since v0.65.0 (only courses that are happening, so the empty state today); `ProgramCourseCards` is gone. |
| `notebook` | group | For `language` only: Program hero art 131:311. `title`, `phrases` (array of { phrase, translation }), `highlight` (1–4: the highlighted phrase), `note` { title, steps, done } (the optional sticky note) |
| `levelTest` | group | *(v0.98.0, Trello #81)* «Тест за входно ниво», for `language` + `adults` only: `formUrl` (a Google Form: https on `docs.google.com/forms/…` or `forms.gle`, no user name, password or port; checked on save and again before it reaches a page, `src/lib/level-test.ts`), `levelFrom` / `levelTo` (A1–C2, «до» not below «от»), `questions` (default 100). With an address, the page's first `textbookSystems` section shows the Level test ticket (1080:259) in place of its `link`, at `#vhoden-test`, and the programme's adults' courses (not «Валидиране на знания») show the Level test link under the price (1081:4819). Empty: nothing shows. The forms open in a new tab; the site collects nothing. |
| `sections` | blocks | See below |

*(v0.78.0)* `{брой}` written in any of a programme's texts (a button, a heading, a paragraph, the SEO fields) shows the number its bubble shows: what the page counts (the sticker shelf, the programmes for teachers), else the bubble's own value; the search index takes the bubble's value as saved (`withCount`, `src/lib/programs.ts`). «Педагогически специалисти» says «Всички {брой} програми» and «{брой} одобрени програми».

`type: language` renders the notebook hero with the flag sticker for `language`. Every other type renders the course-page hero (halftone panel, sticker, tape, count bubble; PR 13); `computer` has its own art in the same box, two drawn browser windows with the sticker on the front one's screen (v0.63.0, 895:1338), and `teachers` a chalkboard with the sticker on its slate and a white edge on the bubble (v0.65.0, 911:1533).

Hero buttons and block links pick a destination from `src/lib/destinations.ts`. On a language page, `languageCourses` goes to the page's own «Предстоящи курсове» when it has courses and to the course listing filtered to the language and audience otherwise.

**Section blocks** (each maps to a component on page 03). Every block but `callout` has `anchor`, `heading`, `highlight` and `lead`; an empty heading hides the heading, an empty list hides the section, and the anchor (lowercase Latin, digits, hyphens) becomes the section's id for the hero's buttons.

| Block | Component | Data |
|---|---|---|
| `features` | Feature card 129:348 | `items` { title, text }; optional `callout` { heading, text, cta } under the cards |
| `levels` | Level card 129:357 | `items` { level, title, text } |
| `steps` | Steps 129:372 (vertical) | `items` { title, text }; optional `callout` { heading, text, cta } above the steps (Callout band 259:449) and a `note` below them (the vouchers page). `layout`: `list`; or `window` (v0.63.0, Trello #56; it was the navy band `band` of v0.61.0, and the migration renames the value), the computer courses' «Как да кандидатствате за безплатен ваучер» on paper (909:1519): the kicker «Обучение с ваучери», the heading, the lead, the callout as a sand warning («Внимание!» in bold, then its text with its phone and e-mail as links) and its button as the primary button on the left, the steps as numbered rows in a drawn browser window on the right; or `board` (v0.65.0, Trello #57; it was the navy band `plainBand` of v0.62.0, renamed by the migration), «Обучения за педагогически специалисти» on paper (912:1690): the heading and the callout's button as the primary button on the left, the steps as numbered rows written in chalk (Caveat Bold, white on navy, live text) on a drawn chalkboard on the right; two to five rows fit, and no kicker. The steps' callout button has `cta.url` (v0.63.0): an https address on another site, which the button opens in a new tab in place of its destination, and whose site name the window's address bar shows (`externalUrl`, `src/lib/destinations.ts`) |
| `textbookSystems` | System card 135:389 | `systems` → Textbook systems; `columns` (two / one); `link` { label, destination } under the cards |
| `systemCards` | System card 240:662 | `cards`: inline cards with the fields of a textbook system, for one page (the voucher programmes, the farmers' courses); `columns`; `link` |
| `certificates` | Certificate card 145:364 | `certificates` → Certificates. The section's anchor is `sertifikati` (homepage «Изпити и сертификати» links here). |
| `faq` | FAQ item 129:335 | `items` { question, answer (rich text, may hold links) } |
| `figures` | Figure card 259:410 | `items` { figure, label } (two by two on a phone); `note` under them. Only official numbers. |
| `callout` | Callout band 259:449 | `layout` (row / stack), `heading`, `text`, `cta`. Phone numbers and email addresses in a callout's text become links (`src/lib/linkify.ts`); a button into the voucher inquiry reports `voucher_apply_click`. |
| `richText` | Section heading 259:2319 + prose | heading + rich text. `layout` (v0.61.0): `text`, or `notebook`, the profession page's Long text / Notebook (592:409) alone and centred (818:6341): the body's H2 is the heading, a bullet list is ticked, a quote is the handwritten note, and the corner sticker is the programme's (`hero.sticker`), or the section's own `sticker` (v0.62.0: the teachers' books and apple beside the hero's globe, 827:6621; one sticker, one meaning). On «Компютърно обучение» and, since v0.65.0, «Педагогически специалисти» the notebook is the wide sheet across the page (v0.63.0, 902:1803): the H2 over the first paragraph and the note on the left, the ticks and the further paragraphs on the right (`src/lib/notebook.ts`), stacked below 1024px |
| `stickers` | Sticker shelf 804:6341 / 835:12439 (v0.61.0) | heading, lead, `items` { title, sticker }: numbered die-cut stickers in the order entered, eight to a row from 1280px, four from 640px, two on a phone. The hero's count bubble takes its number from the shelf (`withComputedBubble`). **Not shown on the page since v0.63.0** (the user, 10.12.2026: the programmes belong inside the course pages, not designed yet): the section and its stickers stay in the CMS, the bubble still counts them, and a hero button to its anchor isn't shown (`hiddenSections`, `src/lib/programs.ts`) |
| `professions` | Direction card (236:3760) | heading only: every published profession, by direction |
| `exams` | Data table 259:621 | heading only: the exams from 60 days ago on |
| `teacherProgrammes` | Programme sheet 836:6572 / 836:12617 (v0.62.0; the Index card's paper with numbered List rows 259:2318) | heading only (centred): every published programme on one taped sheet, in the admin's order; one list, two columns from 1024px (the larger half first: 01–15, 16–29). The hero's count bubble takes its number from the list (`withComputedBubble`), and so does `{брой}` in the page's texts (v0.78.0) |
| `indexCards` | Index card 264:448 | `cards` (up to 3: title, rows numbered or checked, the count on a chip or a navy bubble with its label); numbered rows run on from card to card; optional navy `checklist` { title, items } (the farmers' documents) |
| `projects` | Project card 259:574 | `projects` → Funded projects; the heading beside the cards from 1024px |
| `sendDocument` | Send a document 172:2255 | heading, lead, `steps`, `buttonLabel`, `dropzoneArt` (always / phone only); the languages come from the Translations programme (`translationLanguages`), the dropzone and the button open the wizard (PR 8) |
| `priceFactors` | 172:2288 (without the Page counter 173:378, removed in v0.24.0) | heading, lead, numbered `items` { title, text }; the two actions under them are fixed strings |
| `faqColumns` | FAQ item 129:335 in two columns (172:2357) | `columns` (up to 2: anchor, heading, items { question, answer }, note) |
| `locations` | Location card 125:302 | heading only: the Contact global's locations |

### Textbook systems

System card 135:389: `name`, `kicker` (the publisher chip, e.g. LONGMAN), `count` and `countLabel` (the level bubble), `description`, `levels` (array of { level }; numbered in order on the card), `strip` { label, note } (the navy «Включено» strip). Seeded from Figma: New Total English, SpeakOut, Team Together, Wider World, Gold Experience.

### Certificates

«Изпити и сертификати» in the admin (v0.16.0; the slug is still `certificates`). Certificate card 145:364: `name`, `kind` (required: «Международен сертификат» / «Държавен изпит» / «Изпит за валидиране», the third since v0.84.0; for the admin's form and list, the site doesn't show it), `issuer` (the line above the name, e.g. CAMBRIDGE ESOL), `when` (localized; when a state exam is taken, e.g. «12. клас»: the card's first line when `issuer` is empty), `code` (on the seal: FCE, CAE …), `prep` (the textbook it prepares with). Seeded from Figma: FCE, CAE, CPE, IELTS; and the two state exams, НВО and ДЗИ.

### Professions

Built in PR 13 (`src/collections/Professions.ts`): `directionCode` (3 digits), `directionName`, `name`, `code` (6 digits, unique). Since v0.93.0 `code` is picked from НАПОО's list (`src/lib/napoo-list.ts`: the 2024 list as corrected on 08.01.2026, 193 professions; plus the client's unlisted 101103, labelled so), searched by code or name, and `directionCode` and `directionName` follow from it on save (read-only; Bulgarian). `availability` as on Courses *(v0.33.0, Trello #28)*: a paused profession stays on the ЦПО page greyed out with «не се провежда в момента», a hidden one isn't read; the switch is a column of the admin list. Switching a profession off switches off its courses too, computed on read (v0.44.0); since v0.70.0 (Trello #61) it can be switched off only once none of its courses is on the site, and the same switch exists on the programme pages with courses of their own (teachers, computer, farmers) and on each programme for teachers (hidden altogether only). Ordered by dragging in the admin (`orderable`); the page shows a card per direction where its first profession is. Seeded with the 20 professions in 5 directions of the 2026 list (Figma 236:3755).

*(v0.40.0, Trello #27)* A profession owns its courses (a course's `profession` and `degree`, above), and its form is in tabs:
- **Професия:** the fields above, `topic` (the sticker, as on Courses), and `degrees`, one row per degree of the licence (it was a multi-select of I–III): `degree` (I–IV, each once), `fullHours` (optional: the whole profession's hours, for «50 от 100 ч.»), `document` (optional: the whole profession's document; empty, «Свидетелство за професионална квалификация» with the degree), `entryRequirements` («Кой може да участва»), and optional `steps` and `benefits` that replace the shared ones for that degree. Then `courses`, a join listing the profession's courses (sorted by degree: a join sorted by a localized field writes invalid SQL in Payload 3.92). The admin list's «Курсове» column shows them by degree with «Цяла» / «Част» and the hours (`ProfessionCoursesCell`).
- **Страница:** what the profession's page shares across its courses: `longText` (rich text, the notebook 592:409), `brochure` (a PDF from «Файлове», Brochure 592:415), `steps`, `benefits` (up to six).
- **SEO и адрес:** `slug` (from the name; two professions with one name have the code in it, «hotelierstvo-101103») and `meta`.

The migration (`20261206_142030_profession_courses`) carries each profession's degrees over as rows in their order, takes each profession's slug and sticker from its old-site course (the import made one per profession), and links the farmers' two courses to 081105, II степен, «Част от професията», under the farmers' project. The base seed gives 081105 its page from Figma (575:5568, the notebook 575:5909) on an empty database, or on an existing one while its long text, steps and benefits are all empty; the staging seed gives the farmers' courses their hours (from the old site) and Figma's ten subjects. The profession page, the merge of the old ЦПО courses and the course page's new parts are #27's next two PRs.

*(v0.41.0, Trello #27)* The profession page, `/professional-education/professions-and-specialty/{slug}`, one tab per degree (`?stepen=ii`; the first degree without one). New: `highlight` (Страница tab, localized: the H1's phrase on the highlighter, «растителна защита»). Everything else on the page is computed from the profession, its degree's running courses and what they link (`src/lib/profession-page.ts`): the kicker, the lead, the count bubble, the course cards (hours, days, theory and practice, the document with the degree and the form number), the sample shown with the benefits (the scope's sample from «Документи и лицензи», when the courses share a scope), the funding band (the project when every course names the same one; «Обучението е безплатно» when every course is free) and the degree's own steps, benefits and «Кой може да участва», else the profession's. A paused profession keeps its page with «В момента не се провежда», no courses, `noindex`; a hidden one is a 404. The ЦПО listing links each profession's name; the page is in the search and the sitemap (`search.path.professions`).

*(v0.42.0, Trello #27)* The 20 old ЦПО «courses» (the import's one per profession: category vocational, the code in the tag line, no profession, no groups) merged into their professions. The migration (`20261206_173401_profession_merge`) deletes each one whose code is a profession's, through Payload, unless someone has worked on it since the import (`adminEditedAt` on its latest version, a group or a price): that one stays, named in the migration's log, for an editor to put under its profession. Down brings nothing back (their text is in git, `seed/courses.json` at v0.41.0). Their addresses: the course route (`/courses/{slug}`) answers a slug that is no course's but is a profession's with a permanent redirect (308) to the profession's page; a course created later at that slug wins. The fixtures (`scripts/import/courses.json`, `seed/courses.json`, `scripts/import/course-pages.json`) no longer have them, so the staging seed doesn't bring them back.

*(v0.43.0, Trello #27)* A profession's course on its page (`/courses/{slug}`, Figma 577:5834 / 579:5406). New fields (migration `20261207_085949_course_profession_page`, additive): `courses.highlight` (localized, shown for the profession programmes: the H1's phrase on the highlighter, since such a title has no level to highlight) and `fundedProjects.professionPage.priceNote` (the line under «Безплатно» on a course of the project). The rest is computed (`src/lib/course-profession.ts`): the breadcrumb through the profession; the tags (scope, format, «Безплатно»); the bubble's hours; the ticket's «Хорариум», «Теория / практика», «Следваща група» (while there's no group), «Условия» (the count of the course's degree's conditions, a link to them on the profession's page, `#kak-da-se-vklyuchite`), «Документ» (the wording, the degree, and the form number unless the wording names it) and «Професия» (in place of «Програма»); «За курса» (the course's `longText` on the notebook, beside the profession's brochure); «Учебна програма» (the `subjects` as a table, the total, the theory/practice bar; «Предметите са общи за …» when every course of the profession has the same list); and «Още по професията» (the profession's card with its other courses) in place of «Подобни курсове». The page showed the profession's sticker, as the frames do; since v0.79.0 its hero, notice and notebook show the course's own «Стикер» (the profession's link and brochure keep the profession's). A profession's course without a group has «Запиши се», not «Запитване» (the frame: «запишете се, за да ви уведомим»). «Хорариум» reads «50 от 100 учебни часа» for a part shorter than its degree's `fullHours`, on the ticket (and on the profession page's course cards until v0.79.0).

*(v0.45.0, Trello #39)* The two listings read the courses, not a page of their own. «Езици» (`/courses`) lists the courses of the languages branch; «Професии» (`/professional-education/professions-and-specialty`) the courses that have a profession, with the directions that have courses as chips and the number of published professions in the hero (`src/lib/listings.ts`). Their heroes' copy is fixed (`messages`, from Figma); the counts are computed. The «Професии и специалности» programme (type `vocational`) is no longer rendered or searched: its hero and sections belonged to the page the listing replaced. On a card, a profession's course shows its own sticker (its profession's until v0.79.0), its degree in the bubble, its hours and the year while it has no group, and «по проект» when a project funds it.

### Exams

Built in PR 13 (`src/collections/Exams.ts`), the ЦПО's qualification exams in the Data table: `kind` («Вид изпит»), `subject` («Професия / специалност»), `part` (theory / practice / both), `date` (date and time), `place`, `results` (a link to the results, optional). The page lists them by date from 60 days ago on; without any it shows the table's empty state. Not seeded.

*(v0.30.0, the client, 25.11.2026)* `resultsBy` («Срок за резултатите», a day, not before the exam's day in Sofia) and `resultsPlace` («Място на обявяване на резултатите», localized), both optional. The «Резултати» cell shows the link once there is one; before that, «до 15 декември 2026» and the place under it (`examResults`, `src/lib/exams.ts`); with none of the three it's empty. Migration `20261125_130745_exam_results_deadline`.

*(v0.41.0, Trello #27)* `profession` (optional, a relationship to Professions): a profession's page lists only its exams, in the same table, hidden without any. The ЦПО page lists all of them as before.

### Teacher programmes

Built in PR 13 (`src/collections/TeacherProgrammes.ts`): `number` (official programme number, kept as given, e.g. «01»), `title` (up to 200 characters: the old site's full titles run to 177), `hours` and `credits` (1–3; optional, not on the page: Figma doesn't show them and they're never invented). Ordered by dragging in the admin (`orderable`): the page's order. Seeded with the old site's 29 programmes in the official order 01–29 (`seed/teacher-programmes.json`, codes 38010001–38010029; only the dash of 28 changed). *(v0.62.0, Trello #52)* `theme` is gone: the five themes of the first build, and its shorter titles, were ours, not the old site's; the migration `20261209_145455_teachers_page` drops the column, gives each programme that still has the shorter title the full one, and puts the list in the official order while it is still in the seeded one.

### News

| Field | Type | Notes |
|---|---|---|
| `title`, `slug` | text | |
| `shortTitle` | text | *(PR 15)* The breadcrumb's last crumb («Стажове по GreenHost»); empty: the title |
| `date` | date, required | |
| `cover` | upload → media (`kind: photo`) | Auto duotone (§ 4). Tint 30% on news pages, 55% on the homepage. |
| `excerpt` | textarea | For the lead story, cards and the meta description |
| `lead` | textarea | *(PR 15)* The article's first paragraph, set larger; optional |
| `body` | rich text (Lexical) | **H2 headings feed the contents rail** (TOC item 185:366): each H2 gets an id from its text (`src/lib/news.ts`), the rail its text. H2 and H3 only; the page H1 is the title. Quotes are pull quotes. Two blocks: `newsFigures` (up to 4 Figure cards and a caption) and `newsLinkCard` (label, url, button: one link, in a new window). Reading time is computed (200 words a minute). |
| `gallery` | array of uploads | Not shown yet: no design |
| `related` | relationship → News, max 3 *(proposed)* | |
| `legacyId`, `legacyUrl` | text | *(proposed)* `/News/{id}/{slug}` redirects |

### Offices

`name`, `address`, `phones` (array), `emails` (array), `map`, `routes` (rich text: how to get there), `role` *(proposed: `courses` / `translations-plovdiv` / `translations-sofia`, used by routing)*.

- Seed the three offices from `CLAUDE.md` § 3 in PR 2.
- `hours` *(Trello #10)*: `regular`, the week as rows { `from` day, `to` day (empty for one day), `opens`, `closes` («8:30») }; a day no row covers is a day off. `seasonal`: `startDay`, `startMonth`, `endDay`, `endMonth` and its own `rows`; it applies every year between its dates, both included, and takes over by itself (`src/lib/office-hours.ts`). Day and month names come from the messages, so nothing here is localized. The seed fills the hours of an office that has none, from the client's contact page.
- **Map (proposed):** store coordinates and render a static map image plus an "open in maps" link. An embedded Google Maps iframe sets third-party cookies and would need marketing consent first.

### Translation languages

*(v0.5.0, `docs/admin-redesign.md` decision 7)* The translation global is gone. The Translations page (/translations) is a Program of type `translations` (PR 14), and the agency's languages are its `translationLanguages` (array of { `name` }, shown only for that type). They fill the «Изпратете документ» pair on the homepage, /translations and the contact wizard, and follow the programme's published state; with none, the pair is hidden.

### Funded projects

Built in PR 13 (`src/collections/FundedProjects.ts`): `title`, `code` (e.g. BG16RFPR001-1.004-1004; not shown on the card), `facts` (array of { label, value }), `goals` (array of text, shown as chips), `logoStrip` (upload → media, `kind: logo`). Seeded with the farmers' project from Figma 237:4189 and its EU logo strip.

- Amounts are stored as the official text from the contract (e.g. «175 958 лв»), not as a number to format. **Open item:** since 01.01.2026 Bulgaria uses the euro; ask the client whether to show лв, € or both.
- The logo strip is rendered exactly as uploaded (§ 4).
- Ordered by dragging (`orderable`, v0.31.1); nothing is picked in the `about` global (Trello #36). A programme page's «Проекти» block still picks its own.
- *(v0.37.0, Trello #37)* The form has two tabs. «Карта»: `title`, `stage` (`current` «Текущ» / `finished` «Приключил», required; `status` would collide with the drafts' `_status` enum), `code`, `facts`, `goals`, `logoStrip`. «Подробности», shown only in the project's dialog on the Projects page: `photo` (upload → media, `kind: photo`), `description` (rich text), `documents` (array of { `title`, `file` }: `file` is an upload to «Файлове» or to a PDF in media, where the import's documents are) and `disclaimer` (the programme's text, e.g. «Този документ е създаден в рамките на проект…»). `slug` (sidebar, from the title; the migration gave the existing projects theirs) names the dialog in the address (`/about-us/projects?proekt={slug}`).
- The Projects page (`/about-us/projects`) lists every published project: a carousel of the current ones, then one of the finished ones, each in the drag order, each hidden when empty. Its hero copy is the `about` global's `projects.page` (kicker, heading, highlight, lead). The About page shows the first two (current first) and «Виж всички проекти».
- *(v0.38.0, Trello #37)* The staging seed brings the old «Проекти» page's four finished projects (with Figma's card facts, the old page's text, documents, funding statement and logo strip) and fills the current two's empty description and disclaimer (`docs/seeding.md` § Funded projects). The `disclaimer` keeps its line breaks on the page (the funding statement and the disclaimer are two lines). `title` is a `line` (200 characters): the COVID-19 grant's official title is 123.
- *(v0.43.0, Trello #27)* «Обучения» among a project's `facts` is computed once the project funds a running course (`src/lib/project-trainings.ts`): «част от професията «…», курсове от 150 и 50 учебни часа», in place of a typed fact of that label, else third. A project without courses shows its facts as typed.
- *(v0.41.0, Trello #27)* `professionPage` («На страницата на професията», in «Подробности»): `courseText` (the band's sentence about the courses it funds) and `figures` (up to three rows of `value`, `label`, `note`: «808 140 лв · Стойност на проекта · Стратегически план 2023–2027»). Shown in the funding band of a profession whose degree's courses all name the project; the band hides its figures without any. The base seed fills the farmers' project's from Figma (575:5608) while empty. Migration `20261206_151207_profession_page`. *(v0.43.0)* `priceNote`: under «Безплатно» on the page of a course of the project.
- The site reads projects with access overridden and a published filter: «Файлове» records are staff-only (v0.29.1), so a visitor's read wouldn't expand a document's file. Only published projects and the documents they link are read this way; the file itself was always public at its address.

### Documents / licences

Built in PR 16 (`src/collections/Documents.ts`): `title` (the caption), `type` (licence / certificate / sample), `sampleKind` (*v0.40.0*, a sample's document: «Свидетелство за професионална квалификация», «Удостоверение за професионално обучение» or «Сертификат», required for a sample; a profession's page shows the sample of the document its course ends with, `scopeSample`), `scan` (upload → media, `kind: scan`, shown untinted and full size in a dialog). Ordered by dragging. Only details that appear on the document itself. Seeded with the four licences and certificates and the three sample documents from the About frame's image fills (low resolution: ask the client for the originals).

### Team

Built in PR 16 (`src/collections/Team.ts`): `name`, `role`, `photo` (upload → media, `kind: photo`), ordered by dragging. Not shown: member cards with photos have no design, and «Екип» is off the About page since Trello #35 (the collection and the global's «Екип» tab stay, for when it comes back). Nothing seeded.

### Inquiries

| Field | Type | Notes |
|---|---|---|
| `topic` | select | The six options of Step 1 (100:260): course, voucher, translation, level test, corporate, other |
| `office` | select | Plovdiv / Sofia, for translations |
| `routedTo` | email | Set by the server from the routing table (§ 5) |
| `name`, `email`, `phone`, `message` | text | Step 3: name and email required, phone and message optional |
| `answers` | array of { question, answer } | *(PR 11)* Step 2's answers as the visitor saw them (schedule, level, kind of training, document, kind of translation, languages, company …). The wording is kept as it was when sent: a renamed question or option (v0.17.0, v0.96.4) leaves older inquiries as they were |
| `neededBy` | date, optional, indexed | *(Trello #7)* The day a translation is needed by (noon UTC). Translations only; a real day from today on, in Sofia's time. The admin list sorts open inquiries by it (`byUrgency`). |
| `course` | relationship → Courses, optional | When the wizard was opened from a course |
| `files` | relationship → inquiryFiles (has many) | Translation documents |
| `privacyAck` | checkbox, required | Links to the privacy page |
| `sourcePage` | text | Path the visitor came from (no query strings with personal data) |
| `status` | select | *(v0.10.0, `docs/admin-redesign.md` decision 9)* `new` / `in-progress` / `closed`: «Нова / В работа / Приключено» |
| `contract` | checkbox | *(v0.10.0)* «Довело до договор» (a status until then): such an inquiry isn't deleted after a year |
| `notes` | textarea | Internal |
| `createdAt` | auto | |

### inquiryFiles (upload collection, private)

- Stored outside any public directory or bucket; served only through an authenticated route for editors and admins.
- **Proposed limits (confirm):** PDF, JPG, PNG, DOC, DOCX, ODT; 20 MB per file; 10 files per inquiry. Check the MIME type from the file content, not the extension. Strip EXIF from images.
- **Hardening (v0.24.1):**
  - *Before the body is read* (`src/lib/inquiry-route.ts`, `src/lib/upload-guard.ts`): a form with files needs a `Content-Length`, at most 205 MB; one address sends at most 8 large requests in ten minutes; all addresses together at most 410 MB in two minutes (503 with `Retry-After` beyond that). Only the site's own pages may send it (`Origin`).
  - *While it's read* (`src/lib/inquiry-form.ts`, v0.97.14): the form is parsed as it arrives and the reading stops at the first file past 20 MB, the eleventh file, or a field the wizard doesn't send; until v0.97.14 a server action read all of it into memory first. Caddy refuses more than 206 MB for this route (`deploy/edge/Caddyfile`).
  - *What the file is* (`src/lib/upload-checks.ts`): a DOCX or ODT must be that document (its entries are read from the ZIP's directory, nothing is unpacked), an old `.doc` must be Word's (the same container holds Excel files and installers), a PDF must start and end as one. Documents with macros and archives that claim to unpack to more than 500 MB or 200 times their size are refused («fileUnsafe»).
  - *Images* are decoded and written again (no EXIF, nothing riding along), up to 110 megapixels.
  - *Stored* under a random name with the extension of the checked type; the visitor's name for the file is `originalName`, shown as text. *Served* only as a download (`Content-Disposition: attachment`, a sandboxing CSP, `no-store`).
  - The visitor's address for the rate limits is the one our own proxy wrote into `X-Forwarded-For`, counted from the right by `TRUSTED_PROXY_HOPS` (`src/lib/client-ip.ts`).
- **Proposed:** scan uploads with ClamAV if the user's servers can run it. Not built: PDFs aren't searched for scripts (fillable forms carry them legitimately).

*(v0.46.0, Trello #18; removed in v0.90.0)* «Преброй страниците», which counted a translation inquiry's standard pages in the staff member's browser, is gone: «too much that can break for a currently unnecessary feature» (the user, 17.12.2026). An inquiry's files are downloads only.

### Files (upload collection, public files, staff's list)

«Сайт» → «Файлове» (`files`, v0.29.0; hardened in v0.29.1): PDF, DOC, DOCX and ODT documents a text links to. A file has a name for the list («Име») and, once saved, its address («Адрес за връзка», `/api/files/file/<filename>`, without the host) with a copy button; the editor pastes it as the address of a link in any text.

- **Who:** signed-in staff upload and change, only an admin deletes, `uploadedBy` records the account (set on the server). A visitor gets a file by its exact address; the list (`/api/files`) and the records are staff's.
- **What:** the type is read from the file's first bytes, whatever its name and declared type say. Then the wizard's document checks (`inspectFile`: no macros, no decompression bomb), and for a PDF a search for scripts, launch actions and embedded files (`activePdf`: plain and «#»-coded names, not compressed parts). 20 MB. No fetching from an address, no duplicating.
- **Stored as** `<latin-name>-<8 random hex>.<extension of the checked type>` (`storedFileName`): no spaces or «%» (the text editor rewrites an address that has them into a broken link), no path, never the extension it came with.
- **Served:** a PDF inline with `default-src 'none'; frame-ancestors 'none'` and `nosniff`; a Word or OpenDocument file only as a download, sandboxed.
- **Before Payload reads a form** (`src/proxy.ts`, every multipart POST, PATCH or PUT to `/api/…`, so «Медия» too): a length is required; over 100 KB needs a session Payload signed (`src/lib/session-token.ts`), else 401; over 21 MB is 413. Payload's own limit is 20 MB a file (`upload.limits`).

Photos aren't uploaded here: they belong to the photo field that shows them. The documents the import brought are in `media` (`/api/media/file/import-….pdf`) and stay there.

### Legal pages

`page` (`privacy` / `cookies`, unique: the addresses are fixed, `routes.privacy()` and `routes.cookies()`), `title` and `highlight`, `kicker`, `sections` (array: `heading`, `tocLabel` for the contents rail, which Figma keeps shorter than the heading, and `body` rich text with paragraphs, numbered lists, links, a table block and a link-button block), `updatedOn` (date, shown under the text; empty: hidden), `pdf` (optional upload, for «Изтегли като PDF»; empty: hidden). The approved privacy and cookie policy texts are seeded as given (PR 17). Versions enabled so changes are traceable.

### Redirects

`from` (the old path, stored lowercase without a trailing slash; unique), `to` (a path or an https address; never an address that redirects again), `source` (`import` / `manual`). Every redirect is a 301, so there's no `type`. Our own collection (PR 19), not Payload's redirects plugin: the proxy (`src/proxy.ts`) reads it directly with `pg`, once a minute at most, without loading Payload. Editors read it; the admin edits it.

### Text limits (v0.34.0, Trello #29)

Every text, textarea, email and rich-text field of every collection and global has a maximum length and a character class, set by one pass over the config (`limitedTexts`, `src/fields/text-limits.ts`, applied in `payload.config.ts` after the lists' Bulgarian words). A field's kind comes from `byPath` (`<slug>:<path>`) or else from its name (`byName`); `tests/unit/text-limits.test.ts` fails when a new field has neither. The validator runs on every create and update (the admin, the seeds, scripts) before the field's own check and Payload's default one; text fields also get Payload's `maxLength`. The messages are Bulgarian: «До 120 знака (сега 121).», «Знакът „✔“ не е позволен тук.» (an invisible one by its code, «U+200B»).

Never stored anywhere: control characters (a line break only in a field with several lines), zero-width characters and the bidi controls («Trojan Source»: text that shows differently from what is stored).

| Kind | Max | Characters | Used for |
|---|---|---|---|
| `title` | 120 | prose | titles, headings |
| `highlight` | 60 | prose | a heading's highlighted phrase |
| `kicker` | 80 | prose | the line above a heading |
| `label` | 40 | prose | buttons, chips, tags, short labels |
| `name` | 100 | prose | people, offices, languages, documents |
| `line` | 200 | prose | questions, values, captions, alt texts |
| `fact` | 60 | prose | levels, durations, schedules |
| `short` | 300 | prose, lines | leads, short descriptions |
| `paragraph` | 1000 | prose, lines | a paragraph or two |
| `address` | 200 | prose, lines | addresses |
| `answer` | 2000 | prose, lines | an FAQ answer (rich text) |
| `richText` | 20 000 | prose, lines | other rich text (legal pages, sections) |
| `article` | 30 000 | prose and emoji, lines | a news article's text |
| `slug` / `anchor` | 120 / 60 | a–z, 0–9, «-» | addresses; a generated slug is cut after a whole word (`capSlug`) |
| `digits` | 20 | 0–9 | ЕИК, years, codes |
| `identifier` | 40 | letters, digits, «. - / № _», space | IBAN, BIC, profession codes, МОН form numbers |
| `phone` | 30 | digits, «+ ( ) - . /», space | phone numbers |
| `email` | 254 | no spaces | e-mail addresses |
| `url` / `legacyUrl` | 500 / 1000 | no spaces; starts with https://, http://, /, #, mailto: or tel: | links; the old site's addresses |
| `path` | 1000 | no spaces; starts with / | redirects, an inquiry's page |
| `time` | 5 | 0–9, «:» «.» | opening hours |
| `visitorName` / `visitorLine` / `visitorText` | 120 / 200 / 5000 | any script | what a visitor typed in the wizard |
| `notes` | 5000 | any script, lines | the team's notes on an inquiry |
| `fileName` | 200 | any script | a file's name as uploaded |

Prose: Cyrillic and Latin letters with their accents, digits, spaces (the no-break and thin ones of pasted text too), ASCII punctuation and the typography of Bulgarian text: „“ «» ‘’ – — … № € § ° × ÷ ± • · ® © ™ ′ ″. No Greek, Arabic or Chinese in the content; emoji only in a news article's text (the client's old news use ✔ and ✨).

The contact wizard doesn't refuse an inquiry for a stray character: `cleanVisitorText` drops what no field stores, turns line breaks into spaces in one-line answers, and cuts to the length (`src/lib/inquiry-submit.ts`); a phone number keeps one plain space between its parts and is refused over 30 characters. `pnpm text-limits:report` lists every stored value (published or draft) that a field would refuse at its next save, and exits with 1 if there is one; on staging it runs from the seed image like the staging seed. On the staging seed's content (04.12.2026) all 364 fields fit. A figure's caption under «За нас › В цифри» is a `fact` (60), not a `label` (v0.78.0: «Над 40 000 преведени страници от документи» is 42). The SEO description's `maxLength` went from 200 to 160, where generated descriptions are cut (PR 22); no record had one.

## 4. Media and the image pipeline

`media` is an upload collection with sharp. It has no menu item or library *(v0.6.0, decision 8: `admin.hidden`)*: a file is uploaded, and its alternative text filled in, from the photo field that uses it.

**A file in more than one place keeps its file** *(v0.88.0)*: a duplicated record, or a file picked from the existing ones, shares the media record, and a new file put into it would change every place at once. The form of a file (the drawer behind the field's pencil) lists where it is used (`/api/media/:id/usage`, from the foreign keys to `media`, so arrays and blocks count; versions, tints and Payload's bookkeeping don't), and in more than one place a new file is refused before Payload touches the old one (`beforeOperation`, `src/hooks/shared-media.ts`), with what to do instead: remove it from the field there with «×» and upload the new one. Its alt text and kind still change everywhere: they describe the same picture.

| Field | Notes |
|---|---|
| `alt` | **required** (localized). Decorative images aren't uploaded here; they live in the code. |
| `altReviewed` | checkbox *(proposed)*; false when alt text was drafted during import |
| `kind` | `photo` / `art` / `scan` / `logo` (required) |
| `credit` | optional; the photographer of an Unsplash photo |
| `textInImage` | checkbox, photos only: a poster or a photo with text in it stays out of the wide article banner (`src/lib/media/slots.ts`) and shows whole and untinted at the top of its article instead (v0.81.0) |

**What each kind gets on upload:**

| Kind | Treatment |
|---|---|
| `photo` | **Five pre-composited tints**: 88% (hero), 55% (homepage news), 45% (about and general photos), 38% (the homepage's About island), 30% (news pages). Stored as uploads in the hidden `media-tints` collection, at most 2880 px wide, JPEG without EXIF. |
| `art` | Original only. Optional halftone derivative later if a design needs it. |
| `scan` | Original only; no colour treatment. |
| `logo` | **Served exactly as uploaded** (EU publicity rules). No recompression, tint, crop or reformat. |

Every kind also gets a 480 px WebP `thumbnail` for the admin list; it is never used on the site. **Responsive widths and AVIF/WebP** come from Next's image optimizer (`next/image`) on top of the original or the tint, encoded on the first request for each width and format and kept on disk in a volume that outlives deploys (`/app/.next/cache/images`, 500 MB, least recently used first out; v0.2.2), and behind the CDN once there is one, instead of a dozen pre-generated files per tint. (Implemented in PR 2; the earlier proposal pre-generated widths 480–2880 in both formats.)

**Duotone, as measured in Figma (PR 2).** Figma uses two treatments, and the code reproduces both (`src/lib/media/tints.ts`):

- **55%, 45%, 38% and 30%** (News card 62:240, Polaroid 259:582, Torn window 259:588): the colour photo with a duotone copy on top at the tint's opacity. The duotone is a gradient map of the photo's luminance with three stops, not two: brand/primary-strong #183169 → brand/accent #C0AA81 (at 48%) → bg/warm #F7F3EC, with luminance raised to the power 1.34. Fitted to the Figma images within RMSE 6/255.
- **88%, the homepage hero** (57:301): the photo in greyscale under Figma's blend layers, navy #183169 in *screen* mode and sand #E6D6B8 in *multiply* mode, each at 88%. Figma's render is desaturated first (a filter on the image fill that design context doesn't report; measured in PR 8, mean colour within 1/255). #E6D6B8 appears only here and is not a colour token.

**Rendering (`DuotoneImage`):** the component takes `tint` (88 / 55 / 45 / 30) and `clearOnHover`. It serves the pre-composited variant for that tint as a single image, which is best for LCP. With `clearOnHover`, the colour original sits underneath, lazy-loaded, and the composite fades to `opacity: 0` on hover (`docs/motion.md` § 5).

**Halftone and photos:** the brief says duotone and halftone are applied on upload, and also that halftone dots never go over a regular photo. Resolved as: **photos get duotone only; halftone applies to `art` uploads and to the panel patterns.** The course card panels (42%) and textbook cards (7%) are CSS or SVG dot patterns in navy, not image processing. Confirm with the user.

**Tints live in one file** (`src/lib/media/tints.ts`). A script `media:regen` rebuilds all derivatives if a tint changes.

**Hero photo:** the client's classroom photo, `kind: photo`, tint 88%, loaded at once with `fetchpriority="high"` (it is the mobile LCP element). Seeded from Figma's crop of its image fill (666 × 796); a full-resolution original is an open item.

## 5. Inquiry routing and email

| Topic | Inbox |
|---|---|
| Courses (all language courses, certificates and tests) | office@euro-alliance.net |
| Translations, Plovdiv office | prevod@euro-alliance.net |
| Translations, Sofia office | trans@euro-alliance.net |
| Vouchers, professions, teachers, farmers, computer courses | office@euro-alliance.net **(proposed default; confirm)** |
| Anything unknown | office@euro-alliance.net |

- The table lives in the `inquiryRouting` global (admin-only) so it can change without a deploy. Seed it with the table above.
- On submit the server stores the inquiry first, then sends: (1) the notification to the routed inbox with `Reply-To` set to the visitor; (2) a short confirmation to the visitor (texts in i18n). Files are linked through the authenticated admin, never attached.
- Email goes through Payload's email adapter (Nodemailer, SMTP). **Sender domain, SMTP host and SPF/DKIM/DMARC are open items for the user.**
- **Staging safety:** outside production, `INQUIRY_EMAIL_OVERRIDE` redirects every message to the user's address. Staging must never email the client's inboxes.
- A failed send is retried by a Payload job and never loses the stored inquiry.

## 6. Retention (privacy policy)

- Inquiries that don't lead to a contract are kept **1 year**. A daily Payload job deletes inquiries older than 365 days without the `contract` checkbox, together with their files.
- «Уведоми ме» requests (`notify-requests`, v0.66.0) are kept **1 year**, or until the office marks them notified: the same nightly job deletes both kinds.
- An administrator can delete an inquiry sooner, from the open inquiry in the admin («Изтрий запитването», after confirming; v0.57.0). Its uploaded files are deleted with it by the collection's `afterDelete` hook, as they are when retention deletes it. Editors can't delete.
- The cookie choice is kept 6 months (`docs/motion.md` § 7). No cookie lives longer than 12 months.
- Log the number of deleted records per run (no personal data in logs).

## 7. Globals

| Global | Contents |
|---|---|
| `site` | Company facts (from `CLAUDE.md` § 3), default SEO image. The footer's text under the logo and its optional EU funding notice are in `navigation` since v0.27.0 (`footerNote`, `funding`). |
| `navigation` | Header and footer links. The phone's menu shows the header's, left side first, then right (v0.83.0: its own list, `menu`, is gone). Nav labels are content, so they live here, not in i18n. *(v0.7.0, `docs/admin-redesign.md` decision 10)* A link is picked, not typed: `type` is `page` (a fixed page or view of the site, `page`: the destinations plus the homepage, the About sections, the contact locations and the search; `src/lib/nav-links.ts`), `program` (a relationship, with an optional `anchor` for a section of the page), `course` (a relationship) or `custom` (`url`: an outside site, a phone, an email). A header link with sub-links has no target. The site resolves each link to its address (`resolveNavigation`): a programme or course link follows its page, and is left out while the page isn't published. The footer is a site map since v0.92.0: four columns («Езикови курсове», «Професионално обучение», «Преводи», «Евро Алианс»), one link per page and none to a spot on a page; Facebook is under the logo, from `site.facebook`, and the policies are in the bottom row. |
| `home` | Homepage hero (heading, highlight, lead, two buttons, the photo and an optional second photo), section titles, program cards, the About island (kicker, heading and its highlighted phrase, lead, the result line, the team photo in a polaroid with its caption, a sticker, a button), the translations block (title, lead, steps, button), featured news count, partner logos. Every link picks a destination from a fixed list (`src/lib/destinations.ts`), which gives «Изпити и сертификати» and «Компютърни курсове» their fixed targets. |
| `translation` | Languages (PR 8: they fill the language pair of «Изпратете документ»; hidden with fewer than two) and topics (PR 14) |
| `about` | *(PR 16)* The About page, a group per section in the subnav's order: hero (kicker, title, highlight, lead, photo, two links), history (kicker, heading, highlight, lead, events with year, title, text, an optional `sticker` (key, diploma, medal, seedling, and since v0.67.0 pennant: `src/lib/history-stickers.ts`) and an optional picture, closing (kept and hidden, not shown since v0.57.1); the page groups the events by year into the stops of a journey, each with the first sticker an event of the year has, or a dot, Trello #45; the picture was the year tabs' (Trello #40) and isn't shown since v0.49.0), figures, the «Обучили сме…» statement (audiences, note, up to three polaroids), team (quote, values; kept, not shown on the page since Trello #35, and not searched), standards (kicker, heading, highlight, lead, and the bento's seven tiles: groups and centres with kicker, figure, figure label and caption; languages, programmes (with tags), licence, approach and payment with title and caption; the drawings above them are code, the flags from the published language pages and the licence tile's two scans from «Лицензи»; the ticket's groups and stub were dropped in v0.39.0, Trello #40), licences (→ Documents, links), documents after a course (list, fees box, → Documents as samples), projects (kicker and heading; the cards are the first two published Funded projects since v0.37.0; `page`: the Projects page's hero, Trello #37). The e-learning section (benefits, platforms) was dropped with its data in v0.32.0 (Trello #35). An empty section hides itself and its subnav item. |
| `inquiryRouting` | Routing table (§ 5), admin-only |

## 8. Search

- No index collection *(v0.6.0, `docs/admin-redesign.md` decision 8; a `search` collection until then)*: the search page reads the published content itself. `findSearchRecords` (`src/lib/search-records.ts`) builds one record per published course, program page, profession (v0.41.0), news article and legal page and one for the About page, as a visitor (so drafts stay out). The records are kept in the server's memory and dropped by hooks on those collections and the About global whenever one changes; the sitemap lists the same records.
- Each record: `type` (`course` / `page` / `news`), `title`, `path` (the section, «Езици › Английски»), `excerpt`, `text` (everything the page is found by), `url`, `source` (`news:12`, unique), `sourceId`, `publishedAt`. Bulgarian only until the English site exists.
- Matching (`src/lib/search-match.ts`), as the index's PostgreSQL query did it: words as written, lowercased (there's no Bulgarian dictionary), every word of the query as the start of a word of the page, plus trigram word similarity (above 0.5) on the title and excerpt for typos. Ranked by both, newest first on a tie, 60 results at most.
- The tabs map to `type`: Всичко (all), Курсове (`course`), Страници (`page`), Новини (`news`), each with a count.

## 9. Revalidation and caching

- Pages are server-rendered and cached. Each collection's `afterChange` and `afterDelete` hooks call `revalidateTag` for the affected pages (a course change revalidates the course, the listing, its program and search).
- The tags expire at once (`{ expire: 0 }`, v0.31.1): the next request after a change waits for the fresh read. With `'max'` (stale-while-revalidate) it got the old page, so an editor who published and looked saw nothing until a reload (Trello #36).
- CDN: Cloudflare in front of production (v0.103.0), default caching only: it keeps static files by their extension (`/_next/static/…`, `/api/media/file/….jpg`) as the origin's headers allow, and never a page (every page carries its own CSP nonce, `private, no-store`). So a content change needs no purge. An upload that replaces a file under the same name may show the old one at the edge for up to Cloudflare's default two hours; Payload gives a new upload a new name. No purge is wired; add one only if that changes.
- Drafts use Payload's preview with draft mode; drafts are never cached publicly.
