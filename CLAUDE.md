# CLAUDE.md: Euro Alliance website

Read this file at the start of every session. It holds the rules that always apply. The details live in `docs/`:

| File | Contents |
|---|---|
| `docs/pr-plan.md` | The ordered list of PRs. Work through it in order. |
| `docs/figma-map.md` | Every page and component with its Figma node link, and the build order. |
| `docs/motion.md` | Motion and behaviour. Not reliably in Figma's design context, so implement from this file. |
| `docs/motion-audit.md` | The motion pass (Trello #46): what moves on every page, and the signature moments (all settled in v0.80.0). |
| `docs/cms-schema.md` | Payload collections, access rules, image pipeline, inquiry routing, retention. |
| `docs/i18n.md` | Keys for every fixed UI string (Bulgarian now, English later). |
| `docs/content-import.md` | Importing the current site into Payload, the proposed URL scheme, the 301 map. |
| `docs/measurement.md` | Analytics events and the before/after measurement plan. |
| `docs/git-workflow.md` | Branches, commits, PRs, CI. |
| `docs/decisions.md` | What was decided and what each PR did, deviated from and checked, in order. Search it before changing something. |
| `docs/admin-redesign.md` | The CMS admin redesign brief (11.11.2026): decisions, Figma nodes, the 13 stacked PRs. |
| `docs/contact-offices.md` | The Contact page's offices section (Option A, 20.11.2026): the brief. |
| `docs/reference/globe-demo.html` | Working reference implementation of the homepage globe. |

## 1. The project

Euro Alliance (ЕВРО-АЛИАНС ООД) is a language school, a licensed vocational training centre (ЦПО) and a translation agency in Plovdiv and Sofia, operating since 1999. We are replacing euro-alliance.net. The design is complete and approved in Figma (31.10.2026). You build it as a Next.js app with Payload CMS so the client can edit content themselves. Bulgarian first; English later, on the same templates.

- **The user** (the person you work with): designer and technical lead. Owns the production servers, infrastructure, deployment and the GitHub repository. Reviews and merges every PR. Will publish the project in a portfolio and on LinkedIn, so the before/after numbers matter (`docs/measurement.md`).
- **You (Claude Code):** build the site from Figma through the Figma MCP server, one PR per logical step.
- **The client:** ЕВРО-АЛИАНС ООД. All content comes from them or from their current site.

## 2. Stack

- **Next.js** (App Router) + **TypeScript** (strict) + React. Next.js 16 changed APIs and conventions: before using an API you don't know well in this version, read its page in `node_modules/next/dist/docs/`.
- **Runtime:** Node 24 LTS (`.nvmrc`) and pnpm 11 (`packageManager` in `package.json`).
- **Payload CMS** (MIT) installed inside the same Next.js app (`src/app/(payload)`), on **PostgreSQL** (`@payloadcms/db-postgres`), with migrations committed.
- Server-side rendering with CDN caching. Content changes revalidate pages on demand from Payload hooks (`revalidateTag` / `revalidatePath`).
- **Hosting is on the user's own servers. Do not assume Vercel** or any managed platform. Build a portable Node app: `output: 'standalone'`, a Dockerfile, Postgres via `DATABASE_URL`, media storage behind a Payload storage adapter. Ask the user before choosing anything infrastructure-specific (CDN, object storage, SMTP, preview environments, cron).
- **Fonts**, all self-hosted (no runtime request to Google): Sofia Sans and Sofia Sans Extra Condensed as one subset variable WOFF2 each, made by `scripts/build-fonts.sh` (Cyrillic and Latin together, only the weights in use; PR 4); Caveat the same way, in `public/fonts`, declared in `globals.css` and used only once the page has loaded, so it's fetched after the LCP (`src/styles/font-hand.ts`, PR 23).
- **Styling:** CSS Modules with design tokens as CSS custom properties (decided in PR 1). Tokens come from Figma variables and no component hard-codes a colour.
- **Tests:** Vitest (unit), Playwright (smoke and visual), `@axe-core/playwright` (accessibility), Lighthouse CI (budgets).
- **Rendering:** pages render on request and read the CMS through cached, tagged reads that Payload hooks invalidate (`src/lib/cms.ts`), so a build needs no database. Links don't prefetch. Every response has a fresh Content-Security-Policy nonce, so whole pages aren't cached at a CDN.
- **Staging:** https://staging.euro-alliance.net and https://staging-cms.euro-alliance.net (the admin), behind basic auth, never indexed; CI deploys it on every push to `main` (`deploy/README.md`). Its content is the staging seed (`docs/seeding.md`). Media is a local Docker volume behind the storage adapter.
- **Production:** https://euro-alliance.net and https://cms.euro-alliance.net (the admin), on a Hetzner Cloud server in the client's project beside the CRM; deployed by hand per released version («Deploy production» workflow), with nightly backups to a Storage Box, behind Cloudflare (`deploy/README.md`, «Production (Hetzner)», «Cloudflare»). The domain's registration and the mail stay at SuperHosting; its DNS is at Cloudflare.
- Use the current stable versions at scaffold time, pin them, and list them in the PR 1 description.

Proposed layout:

```
src/
  app/(frontend)/       public site routes
  app/(payload)/        Payload admin and API (generated by Payload)
  payload.config.ts
  collections/  globals/  blocks/  hooks/  jobs/
  components/ui/        Button, Chip, Checkbox, RadioCard, Toggle
  components/shell/     Header, Footer, InquiryBand, MobileMenu, Logo
  components/patterns/  SectionHeading, ListRow, IndexCard, FigureCard, CalloutBand, CountBubble, ...
  components/visuals/   Sticker, Flag, CourseVisual, ProgramHeroArt, Marquee, Globe, DuotoneImage, Halftone
  components/sections/  page sections rendered from CMS blocks
  lib/                  routes.ts, slug.ts, analytics.ts, consent.ts, format.ts
  styles/tokens.css     generated from Figma variables
  messages/bg.json  messages/en.json
docs/
tests/
```

## 3. Rule one: never invent content

Use only official information from the client or from euro-alliance.net. **Never invent prices, dates, people, numbers, quotes, testimonials, photos or claims.** That includes seed data, fixtures and "realistic placeholders".

- In code, a component hides an element when its CMS field is empty. No «Lorem ipsum», no "TBD", no placeholder image in production.
- When a value is unknown, list it under **Open items** in the PR description so the user can ask the client.
- No price list page («Ценоразпис») and no «Екип» link: there is no official price list, and the About page has no team section. Add either only if the client supplies it.
- Unit tests and component fixtures may use obviously fake values (`Test course A`) that can never reach production data.
- Copy shown in the approved Figma file is approved content and may be used as seed data.
- Every image in the approved Figma file is approved content (the user, 02.11.2026): its photos, scans, maps, stickers and logos are used in their slots, ported at full resolution from pages 03–06 (not 00 Before, 01 Directions or 99 Playground). Slots Figma doesn't cover may take an Unsplash photo the user picks (news covers, the homepage's small photo); About page photos beyond Figma's are the client's only. Courses never have a photo: the Course card and the course page use the Course visual and sticker. If a picture is missing, its slot shows the no-image state, or its section stays hidden, until one is supplied.

### Verified client facts (use exactly as written)

- **Company:** ЕВРО-АЛИАНС ООД, ЕИК 115302753. Founded 08.02.1999 in Plovdiv.
- **Licences:** licensed ЦПО at НАПОО since 2003, licence № 200312088 from 15.11.2003. Certified ISO 9001:2015 and ISO 17100:2015 (translations). Also holds a tour operator certificate.
- **Wording:** «от 1999 г.» everywhere. Never «20 години» (their old text, outdated).
- **Bank:** Инвестбанк, IBAN BG58 IORT 8129 1003 0255 00, BIC IORTBGSF.

| Office | Address | Phone | Email |
|---|---|---|---|
| Central / courses | Пловдив 4003, ул. Самара №13 | +359 886 601 108 | office@euro-alliance.net |
| Translations Plovdiv | Пловдив 4003, ул. Самара №13 | +359 885 504 509 | prevod@euro-alliance.net |
| Translations Sofia | София, ул. Георги С. Раковски 125 | +359 884 252 909 | trans@euro-alliance.net |

- **Languages taught (7):** English, German, French, Spanish, Italian, Bulgarian, Russian. Russian is for students only. Bulgarian is one page with two tabs: «БЕЛ» (Български език и литература, exam preparation for students: ДЗИ, НВО) and «За чужденци» (Bulgarian for foreigners) (the user, 02.11.2026).
- **Programmes:** language courses for students and adults; language certificates and entry-level tests; vouchers through the Employment Agency (agreement № ДОб-3-00501 #3 from 06.11.2025); ЦПО professions (20 professions in 5 directions, 2026 list); pedagogical specialists (29 programmes, 1–3 credits under Наредба 12); farmers (150 h and 50 h courses, free, under Strategic Plan 2023–2027); computer courses (8 programme areas, groups of 8–12, Google Classroom); translations and legalisation.
- **Funded projects:** BG16RFPR001-1.004-1004 (production capacity), 175 958 лв. Farmers training, 808 140 лв, 100% grant, started 03.12.2025, 36 months.
- **Supervisory authority (КЗЛД):** гр. София 1592, бул. „Проф. Цветан Лазаров“ № 2, тел. 02 915 3 518, kzld@cpdp.bg, www.cpdp.bg.

## 4. Figma MCP workflow (the build route)

**File:** https://www.figma.com/design/0DS5cbqWVsErHFWV8hfOxh (file key `0DS5cbqWVsErHFWV8hfOxh`). Node links and build order: `docs/figma-map.md`.

**Setup** (once per machine): Figma's recommended route is its Claude Code plugin; the alternative is
`claude mcp add --transport http figma https://mcp.figma.com/mcp`, then run `/mcp` inside Claude Code and authenticate. Confirm the server is connected before PR 3.

**For every page or component:**

1. Call `get_design_context` on the exact node link. For a large page frame, call `get_metadata` first and then `get_design_context` section by section, so nothing is truncated.
2. Call `get_screenshot` on the same node and compare your result against it.
3. Use `get_variable_defs` for tokens. Map every value to our token names; never paste raw hex values or pixel values that already exist as tokens.
4. Build with the project's own components. The React + Tailwind code that the MCP returns is a reference, **never shipped as-is**.

**Also:**

- Where design context and the screenshot disagree, the screenshot is what was approved. Follow it and note the difference in the PR.
- **The Figma file is read-only for you.** Do not change the design. The only writes are the Code Connect mappings (PR 26), and only after the user says go.
- Motion and behaviour come from `docs/motion.md`, not from design context.
- Photos come from Payload media. Stickers, flags and the logo are exported once into `src/assets/` (SVG when they are vector). Never hotlink asset URLs returned by the MCP; they can expire.
- **Text is text.** Every string on a badge, bubble, sticker, pill or button is live text from `messages/*.json` or the CMS, never baked into an image.
- Frames named «Prototype · … landing (not a template)» are the start states of the one-time landing motion. Read them for start values; they are not templates.
- Once the code components exist, Code Connect maps every Figma component to its code component (`get_code_connect_suggestions`, then `send_code_connect_mappings`).

## 5. Design tokens

Variables (collection «Color», `VariableCollectionId:1:7`). They live in `src/styles/tokens.css` (PR 3) with the type, layout, shape, shadow, focus and motion tokens; `/dev/tokens` shows them all (run with `DEV_PAGES=true`). The tables are for checking.

| Variable | Value | CSS custom property |
|---|---|---|
| brand/primary | #0C427E | `--color-brand-primary` |
| brand/primary-strong | #183169 | `--color-brand-primary-strong` |
| brand/accent | #C0AA81 | `--color-brand-accent` |
| bg/page | #FFFFFF | `--color-bg-page` |
| bg/subtle | #F5F6F8 | `--color-bg-subtle` |
| bg/warm | #F7F3EC | `--color-bg-warm` |
| bg/accent-subtle | #EDE3D0 | `--color-brand-accent-subtle` (Figma's code syntax) |
| text/primary | #14202E | `--color-text-primary` |
| text/muted | #5A6676 | `--color-text-muted` |
| text/on-brand | #FFFFFF | `--color-text-on-brand` |
| border/default | #DCE1E7 | `--color-border-default` |

Page 02 Foundations is empty (checked in PR 3), and Figma has one text style, «Label/M». The type scale below is measured from the components and templates; sizes scale fluidly between the 390 and 1440 frames.

| Token | Font | Weight | Size / line height (px) |
|---|---|---|---|
| `--type-display` | Sofia Sans Extra Condensed | Black from 768 px, ExtraBold below (as in the frames) | 76 / 0.96, mobile 48 |
| `--type-h2` | Sofia Sans Extra Condensed | ExtraBold | 52 / 1, mobile 36 |
| `--type-h3` | Sofia Sans Extra Condensed | Bold | 29 / 1 |
| `--type-figure` | Sofia Sans Extra Condensed | ExtraBold | 44 / 0.96 |
| `--type-lead` | Sofia Sans | Regular | 19 / 1.52, mobile 17 |
| `--type-body` | Sofia Sans | Regular | 16 / 1.5 |
| `--type-small` | Sofia Sans | Regular | 15 / 1.5 |
| `--type-label` | Sofia Sans | SemiBold | 16 / 1.2 (Label/M) |
| `--type-kicker` | Sofia Sans Extra Condensed | Bold, uppercase, 0.06em | 15 / 1.55 |
| `--font-hand` | Caveat | Bold | per Figma |

Components whose own sizes sit between these steps (card titles at 28–32 px, prices at 34 px) take them from their Figma node.

**Contrast** (the old site failed on 200 elements, so this matters):
- brand/accent (#C0AA81) is about 2.2:1 on white and 2:1 on paper. **Never use it for text on light backgrounds.** Decoration, highlighter and stickers only.
- Sand on navy (count bubble) is about 4.4:1 on brand/primary and 5.5:1 on brand/primary-strong. The bubble uses brand/primary-strong; keep the small label at least as large as in Figma.
- text/muted on bg/warm is about 5.3:1: fine for body text.
- `tests/unit/contrast.test.ts` checks every text/background pair the components use against WCAG AA, reading the colours from `tokens.css`. Add a row when a component uses a new pair.

## 6. Approved design rules

- **Paper and header:** one warm paper background (bg/warm #F7F3EC) on every section, no colour stripes. Only the navy inquiry band and the footer break it. The white header has a torn bottom edge and a soft shadow.
- **Stickers:** die-cut, duotone, white edge, navy shadow. One sticker, one meaning; never reuse a sticker for a different meaning on the same page.
- **Flags:** real colours with light grain.
- **Program heroes:** language pages use the notebook hero with a flag sticker. All other program pages use the course-page hero (halftone panel, sticker, tape, navy count bubble), never the notebook.
- **Count / level bubble:** navy circle, sand number, small label, tilted −8°.
- **Halftone:** navy dots, 42% on course card panels, 7% on textbook cards. **Never halftone dots over a regular photo.**
- **Photos:** Figma's (all approved) and the client's; Unsplash only for slots Figma doesn't cover (§ 3). Medium tint (colour + 45% duotone), polaroid or taped. A photo must be understandable without a caption. Tints: hero 88%; news cards 30% on news pages and 55% on the homepage (Tint=Strong); about page photos 45%; the homepage's About island 38%. They clear to full colour on hover where the design says so.
- **About hero:** torn-paper window showing the team photo (forum 2026), with the small «А» bubble.
- **Lists and pills:** pills always have a visible label above them. Lists use Index card or List row. Paired cards have equal heights. 32 px between cards.
- **Highlighter:** a sand highlighter on one phrase per headline, never more.
- **EU logo strips:** exactly as supplied (publicity rules). No recolouring, cropping, tinting or reordering.

## 7. Behaviour (summary; the full spec is `docs/motion.md`)

- One-time landing motion per page: copy fades up about 30 px, hero art settles. Ease-out, about 0.85 s. Nothing loops except the strips and the globe.
- Language strip and partner logos: 56 px tall, about 18 px/s, pause on hover.
- Homepage globe: turns only while the page scrolls (about 0.22° per px), eased, stops when scrolling stops.
- Hovers: buttons 0.15 s, cards 0.25 s, news 0.35 s.
- `prefers-reduced-motion`: no landing motion, no moving strips, the globe stays still.
- Cookie consent with equal-weight «Само задължителни» and «Приеми всички», «Настройки» for categories, choice stored 6 months, Consent Mode v2.
- **Links:** the logo goes to the homepage (on the homepage it scrolls to the top). Every card and button has a destination. In-page actions (filters, «Покажи още», «Копирай адреса», PDF download, wizard steps) are `<button>`s, not links.
- Contact wizard: 3 steps + done, topic preselected from the page the visitor came from.

## 8. Accessibility baseline

- Semantic landmarks (`header`, `nav`, `main`, `footer`), a skip link, exactly one H1 per page, no skipped heading levels.
- Every interactive element is reachable and operable by keyboard, with a visible `:focus-visible` state.
- Every link and button has an accessible name. Icon-only controls get an `aria-label` from `messages/*.json`.
- Every image has alt text (decorative art gets `alt=""`). Media uploads require alt text in Payload.
- `lang="bg"` on Bulgarian pages.
- Hover-only effects are under `@media (hover: hover)`; keyboard focus gets the same visual state.

## 9. Definition of done (per page)

A page PR is done when all of these hold:

1. **Matches Figma** at 1440 and 390 px: side-by-side with `get_screenshot` of the desktop and mobile nodes, saved in `docs/screenshots/<page>/`.
2. **Layout audit** at 1440, 1024, 768, 390 and 360 px: no horizontal overflow, no colliding neighbours, nothing off the page edge, and every card and button keeps its hover and its link. A Playwright test asserts `document.documentElement.scrollWidth <= innerWidth` at each width.
3. **Lighthouse** (mobile, lab, median of 3 runs), proposed targets: Performance ≥ 90 (desktop ≥ 95), Accessibility 100, Best Practices 100, SEO 100, LCP ≤ 2.5 s, CLS ≤ 0.05, TBT ≤ 200 ms. The user may change these; Lighthouse CI enforces whatever is in `lighthouserc`. The mobile LCP budget stays 2.5 s: a page that misses it goes on `lcpFlagged` in `lighthouserc.cjs` (still measured, reported as a warning) and is named in the PR.
4. **axe clean:** zero violations from `@axe-core/playwright` on the page at both widths, including open states (menu, filters sheet, wizard steps, cookie settings).
5. **Reduced motion respected:** a Playwright test with `reducedMotion: 'reduce'` checks that no landing animation runs and strips and globe are still.
6. **Content rule respected:** no invented content; empty fields hide their element.
7. **Strings:** every fixed UI string comes from `messages/bg.json` with a key that is listed in `docs/i18n.md`.

## 10. Git (summary; the full rules are `docs/git-workflow.md`)

- **Never push to `main`** (the user, 09.11.2026; it replaces the straight-to-`main` rule of 31.10.2026). Every change goes through a branch and a pull request, which the user reviews and merges. Never force-push `main`.
- **One PR per version.** Each PR raises `version` in `package.json` (SemVer, `0.x` until launch, `1.0.0` at launch): minor for new features, content or tooling, patch for fixes only. Its title ends with the version, `feat(seed): staging seed (v0.2.0)`. Once it's merged and CI is green on `main`, the release workflow tags `v<version>` and publishes a GitHub release with the PR's description (`docs/git-workflow.md` § 6).
- One step from `docs/pr-plan.md` per PR, as small Conventional Commits that each build. A PR that needs one still open branches from it and says so.
- Before pushing, run every CI check locally (typecheck, lint, format, unit, build, e2e, Lighthouse). After pushing, confirm CI is green on the PR; if it isn't, fix it on the branch.
- The PR description holds the summary, Figma links, deviations and open items. The PR's note (what it did, its deviations and checks) goes at the end of `docs/decisions.md`; what stays open goes into § 12; the Figma side-by-side screenshots into `docs/screenshots/`.
- A migration is written in SQL, never with Payload's Local API: Payload reads with the newest schema, so such a migration breaks once a later one adds a column (v0.46.2). Test a migration by starting the build against the previous release's database, all pending migrations at once.
- Secrets only in env. Never commit `.env*` files other than `.env.example`.

## 11. Commands

Use Node 24 (`nvm use` reads `.nvmrc`). pnpm switches itself to the version in `package.json`.

| Task | Command |
|---|---|
| Install | `pnpm install` |
| Local database | `docker compose up -d` (PostgreSQL 18 on port 5432; set `DB_PORT` if it's taken) |
| Environment | `cp .env.example .env`, then set `PAYLOAD_SECRET` |
| Migrate and seed | `pnpm migrate`, then `pnpm seed` (fills in missing company facts and offices; never overwrites) |
| Staging content | `pnpm seed:scrape` locally (the old site → fixtures in `seed/`, committed), then `SEED_TARGET=staging pnpm seed:staging [--dry-run]` on the box from the Dockerfile's `seed` stage (`docs/seeding.md`) |
| Dev server | `pnpm dev` (http://localhost:3200, admin at `/admin`; the first account created is the admin, while `ALLOW_FIRST_USER=true`) |
| Production build | `pnpm build` (standalone server in `.next/standalone`) |
| Run the build | `pnpm start` (port 3200 unless `PORT` is set; reads `.env` if present; pages need the database) |
| Typecheck | `pnpm typecheck` |
| Lint and format | `pnpm lint`, `pnpm format:check` (`pnpm format` fixes formatting) |
| Unit tests | `pnpm test` (`pnpm test:watch` while working) |
| Integration tests | `pnpm test:int` (Payload against `TEST_DATABASE_URL`, which is wiped and migrated on every run) |
| Schema change | edit the config, then `pnpm migrate:create <name>`, `pnpm generate:types`, `pnpm generate:importmap`, and commit all of it; CI fails if any of them is stale |
| Rebuild photo tints | `pnpm media:regen` (after changing `src/lib/media/tints.ts`) |
| Text limits report | `pnpm text-limits:report` (stored values a text field would refuse at their next save; exits 1 if any) |
| Dev reference pages | `DEV_PAGES=true pnpm dev`, then `/dev/tokens`, `/dev/components`, `/dev/patterns`, `/dev/visuals`, `/dev/cards`, `/dev/course`, `/dev/course-profession`, `/dev/listing-languages`, `/dev/listing-professions` and `/dev/news` (never set in production) |
| Visual snapshots | run in CI only (Linux renders). New ones are written on the first run and uploaded as the `visual-snapshots` artifact; commit them under `tests/e2e/__screenshots__/` |
| E2E | `pnpm build && pnpm test:e2e` (serves the build on port 3100 against the database in `.env`; first run: `pnpm exec playwright install chromium`) |
| Lighthouse | `pnpm build && pnpm lhci` (mobile and desktop budgets; reports in `lighthouse-reports/`). CI is the reference: a busy laptop runs slower than CI, and the simulated mobile LCP moves with it |
| Rebuild fonts | `scripts/build-fonts.sh` (needs `pip install fonttools brotli`) |
| Docker image | `docker build -t euro-alliance .` |

The content import is the staging seed (`docs/seeding.md`). `pnpm import:covers` applies the local photo picker's choices (local only).

**Production start:** the Docker image has no CLI. When the server starts, before it takes requests (`src/instrumentation.ts`), Payload applies pending migrations (`prodMigrations`) and fills in what's missing in the database (the base seed). Mount a volume at `/app/media` for uploads; `/app/.next/cache/images` (next/image's encoded files) is a volume too, so they outlive a deploy.

**Adding a page:** name its route folder with the segments from `src/lib/routes.ts` (a unit test enforces this), add it to `tests/e2e/pages.ts` so the shared checks run on it, and add key pages to `paths` in `lighthouserc.cjs` (and to `lcpFlagged` only if it misses the LCP budget, named in the commit notes).

## 12. Open items (keep this list current)

Only what is still open. What was decided, and what each PR did, deviated from and checked, is in `docs/decisions.md` (these were the «Decided» lists and the dated «From …» notes of this section until v0.46.1): search it before changing something. A PR adds its note there; what stays open after it comes here, with the note's name in brackets.

Waiting on the client:
- What runs (v0.73.1, their message of 11.12.2026): «от 25.01.2026» for the farmers' 150 h course was taken as 25.01.2027 («двата са от 2027 г.»): confirm. The two running English voucher courses (A1–B1 from 22.10.2026, A2–B2 from 10.11.2026) also take paying participants: where to say it, and at what price?
- Old news: do they want all 203 old articles kept? (The covers are settled: v0.28.0.) Pictures inside the article texts aren't imported (no design).
- The tour operator certificate: its number and exact wording (not in the `site` global until supplied).
- Free teacher training under ОП «Наука и образование за интелигентен растеж»: their site still lists it beside «Обучения на място» and «Изнесени обучения» (checked 02.11.2026, the user: «check yourself»), so it stays (since v0.62.0 the third row of the navy band, which the office can delete). The programme period (2014–2020) has closed: worth one sentence with the client.
- Tracking accounts (v0.104.0): the client runs Google Ads and Facebook ads but has lost access to GA4, Search Console, Google Ads and Meta. Before launch: Search Console as a Domain property with a TXT record at Cloudflare under their own Google account; a new GA4 property (`GA4_MEASUREMENT_ID`, `wizard_submit` as the key event) with access for the user. Then recover Google Ads and Meta (the Ads customer ID is on their invoices or card statement; Meta's ad charges), or from whoever runs the campaigns, and confirm the tags' IDs (`deploy/production/site.env.example`).
- The policies with the marketing tags (v0.104.0): the cookie policy's «Маркетинг» row (CMS) still says «Само ако сайтът показва реклами…», and the privacy policy says no data goes to third parties for marketing. Proposed: «Маркетинг: измерват резултата от рекламите ни в Google и Facebook (Google Ads, Meta)», and Google and Meta named as recipients when marketing is accepted. Their wording, before launch. The banner's own description is changed (`consent.categories.marketing`): confirm.
- Partner logos: Figma has eight (Агенция по заетостта, НАПОО, Аграрен университет, Pearson Longman, Oxford University Press, ТПК Пловдив, ПУ «Паисий Хилендарски», Gateway School of English) as 150 px greyscale images. Is the list current, and are there sharper originals? They're in `src/seed/partners/` until then.
- The contact page's location cards use Figma's coordinates and Sofia's «1000» postcode: confirm both (PR 11).
- Working hours, seeded from their contact page on 19.11.2026: confirm (v0.20.0).
- The wizard (v0.96.4): Step 1's «Превод» card still reads «Писмен или устен превод, легализация, изпращане на документ»: drop «устен» there too, and where should someone who needs an interpreter go now (the office's phone, «Друго», a line under «Вид превод»)? «Вид обучение», the label of «Безплатно по проект/с ваучер» and «Индивидуална програма», is ours: confirm, or give theirs. «Съобщение (описание на запитването)» no longer says the message is optional: make it required? [optional, as before]
- A response time for the confirmation e-mail and the Translations page: none is promised until they give one (PR 11, v0.24.0).
- Vouchers: the «6 курса» bubble and the «4 / 2 курса» on the cards are Figma's; the Agency's voucher page to link from step 1 (PR 13).
- ЦПО: «Хотелиерство» twice in direction 101: НАПОО's list in force since 01.01.2026 has it only as 101303 (degrees I–IV); 101103 isn't in it (101101 is «Обредно-ритуални дейности»). Merge the 101103 profession (I степен) into 101303? Until then the admin offers 101103 as «не е в списъка на НАПОО» (v0.93.0). Also: 103201 is «Охранител – гражданска, корпоративна сигурност и опазване на обществения ред» since order РД09-30/08.01.2026; the site says it without «Охранител –». What they publish about exams (PR 13). Which page «Списъка на професиите на НАПОО» links to (v0.40.0).
- Teachers: hours and credits per programme (PR 13). A programme's «Запитване →» fills «Друго»'s «Тема» with «<title> (<code>)»: proposed wording (v0.75.0). The paused course «Квалификация на педагогически специалисти» still says «29 програми» in its description and «Програма»: a course's text fields don't take «{брой}» (v0.78.0; its card tag counts them since v0.89.0).
- The farmers' EU logo strip (Strategic Plan 2023–2027) is Figma's image: is it their official file? (PR 13)
- The farmers' course «Включено»: the old page says «Безплатно настаняване, изхранване, пътуване и транспорт», the frame «обучение, настаняване в хотел, изхранване и кафе-паузи» (v0.43.0). The 50 h course's own text; the degrees' full hours, for «X от Y ч.»; the profession's brochure as a PDF (v0.41.0, v0.43.0).
- «Политика по качеството (EN ISO 9001)»: the policy's file. The licences' scans are low resolution: the originals (PR 16).
- The policies: the date each text took effect (since v0.96.1 «Последна актуализация» shows the day the text last changed here, 11.12.2026 and 01.11.2026, and follows every change of the text), and what they promise against what the site does (essential cookies, how long translation documents and inquiries are kept, the hosting provider, the recipients) (PR 17).
- The EU funding notice is out of the footer at their wish: is the project's card under «За нас» enough for the grant's publicity rules? (v0.27.0)
- Projects: Sub-measure 1.1 and BG06RDNP001-1.001-0031, one project or two? The logo strips' alt texts are drafts (v0.38.0).
- The logo: a mark for the favicon, the map pins and the admin (they sent none), and whether the site's navy and sand should follow the logo's (v0.23.0).
- The four Alliance Contest results lists (children's names and scores) are withheld from the public repository: do they go back on the site? (the staging seed)
- HSTS: does every subdomain of the site's domain serve HTTPS? (PR 24)
- The free entry-level test (v0.98.0): only English (A1–B2) and German (A1–B1) for adults have a Google Form. If French, Spanish, Italian or Bulgarian for foreigners get one, the office adds it in the programme's «Тест за входно ниво».
- «Файлове»: do they need spreadsheets (XLSX), or have fillable PDF forms with scripts (refused today)? (v0.29.0, v0.29.1) Greek in text fields («Ελληνικά»)? (v0.34.0)

Waiting on the user:
- Production on Hetzner (v0.102.0) behind Cloudflare (v0.103.0): order the server and the Storage Box, set it up, the Cloudflare zone (records checked against SuperHosting's, then the nameservers), move the CRM, copy staging's content, the `no-reply@` mailbox at SuperHosting, then the cut-over (`deploy/README.md`, «Production (Hetzner)», «Cloudflare»).
- The hide switch (v0.70.0): what a hidden address answers is not decided. Today a hidden course is a 404 (a 301 to its profession when its address matches a visible profession's) and a hidden profession or programme page a 404; the card suggests a 302 from a hidden course to its profession. A course left «с бележка» counts as off for hiding its profession: right?
- «Професионално обучение» (v0.74.0): the hero's «Безплатни курсове» went with the «Безплатни» tab: link it somewhere, or leave it out? «Компютърно обучение» shows as a card only while one of its courses runs; a licensed profession's «Запитване →» names it in the wizard's message («Интересувам се от професия …», proposed wording).
- «Обучение за земеделци» (v0.72.0) has no page: its address leads to the profession's. Its texts stay in the admin, shown nowhere: which move to the profession's page (the seven subjects, the fifth condition, the documents' checklist, the «настаняване, изхранване…» strip, the hero's lead)? Then the programme's editor can go from the admin.
- «Уведоми ме» (v0.66.0): the site e-mails nobody, the office writes to «Чакащи известие» by hand: sending from the site needs SMTP and double opt-in first. A request is deleted a year after it was left or the night after it is marked «Уведомен»: is that the wanted reading of «or until notified»? The error colour is the wizard's navy, not Figma's red [the card]. A profession's degree without courses still opens the wizard. The rate limits are in memory, per app instance.
- The wizard's «Безплатно по проект/с ваучер» is stored and routed as a voucher inquiry, so a question about a project's free course is labelled «Обучение с ваучер» in the admin and the staff e-mail's subject (v0.96.4): rename the topic «Безплатно обучение (проект или ваучер)», or keep it?
- Staging's news show a picture on 18 of 203 articles until the staging seed runs there (`docs/seeding.md`): it brings the other covers (73 the client's, 123 free photos) and the bodies with v0.81.0's headings and lists.
- On staging, after the merges of 07.12.2026: `pnpm text-limits:report` (a value it lists blocks its record's next save, v0.34.0), and a look at «За нас › Стандарти» (v0.39.0's migration dropped the old ticket's texts).
- The header's labels are the CMS's, and the phone's menu shows the same links (v0.83.0): the frames show «Езици · Професии · Преводи», the navigation says «Езикови курсове · Професионално обучение ▾ · Преводи» («Навигация» in the admin). The «Професии и специалности» programme in the admin is no longer rendered: delete it, or keep it for its texts? (v0.45.0)
- The listings' addresses: «Езици» at `/courses` and «Професии» at `/professional-education/professions-and-specialty` are the default that moves no address; the card had left the choice open (v0.45.0).
- «Педагогически специалисти» (v0.62.0) follows the profession page too. On staging after the merge: a look at the page (the migration swaps the sections, the titles and the order only while they read as seeded). Its «Предстоящи курсове» is the empty state until a teachers' course has a group; such a course then shows as a Course card (v0.65.0).
- The eight IT courses (v0.73.0) are hidden until announced: the office shows one with «Покажи отново». Until v0.73.0 staging's computer page listed ten cards, not two. The sticker shelf kept in the admin now repeats them: delete it?
- «Компютърно обучение» (v0.61.0): it lists every published course of its branch, with or without a group, as a profession's page does, so the two DigComp courses show; the other programme pages list only courses that are happening (07.12.2026). Confirm, or give the two courses groups. On staging after the merge: a look at the page (the migration swaps the sections only while they read as seeded).
- «Компютърно обучение» v2 (v0.63.0): the hero has no «Програмите» button (its section left the page) and still says «8 програми»: drop the button for good and count the courses («2 курса»)? The Course cards show what the two courses hold, not the frame's stand-ins (hours in the bubble, «Безплатно» / «с ваучер»): a price of 0 on a group, or new fields? The button «Обучение с ваучери» opens https://www.az.government.bg/bg/: or the application form itself? The wide notebook on a profession's page too? The «Стикери» section stays in the admin and isn't shown: where the eight programmes go on a course page.
- The same page says «Компютърно обучение» (the old site's); the navigation, the search and the admin still say «Компютърни курсове». The vouchers page keeps our wording of the two programmes' cards (its steps are the old site's since v0.64.0), and the two DigComp courses' descriptions are ours: bring them to the old site's wording too? (v0.61.0)
- The voucher island (v0.64.0) is one text in the seed but a section of its own on each of the two pages: an edit on one doesn't change the other. A single shared record (a global)? Its kicker «Обучение с ваучери» repeats the title on the vouchers page [kept, the frame's].
- The About subnav and «Виж всички проекти»: the user saw the page scroll back up on staging (07.12.2026); not reproduced locally in Chromium or WebKit, where each lands on its section. Which click, in which browser?
- A profession's course without a group has «Запиши се» (the frame); the 02.11 decision gave a free course «Запитване» (v0.43.0).
- A virus scan (ClamAV on the VPS) for the wizard's uploads and «Файлове» (v0.24.1, v0.29.1).
- The About hero's team photo is 900 px wide: cap it at half its file's width, or upscale the file? (v0.27.2)
- News: Figma's seven covers are 900 px wide, under the article banner's 908 px slot, so those banners show no photo: sharper originals, or a slot of 900? Are the GreenHost photos the covers of articles 212 and 211? (the staging seed, PR 16)
- Staging's before/after numbers for the About load time (v0.2.2); the screen-reader spot checks (PR 25).
- «История»: the journey between 640 and 1023px is the phone's layout in a 520px column (no tablet frame). A milestone without a sticker is a sand dot (the card's default, not in Figma); there are five stickers since v0.67.0 (the pennant, set on staging's 2013 by v0.80.1's migration; 2013 isn't in the seed until its text is confirmed), so a sixth year needs a new one drawn or stays a dot.
- Lighthouse on `/about-us` and `/contact-us` sits on the 0.90 performance minimum in CI. About's hero photo is at quality 90 since v0.57.2 (measured 0.91 on a laptop); the lasting fix is the pages' render delay, not yet looked into. The official team photo (on staging) isn't in the seed, so CI measures Figma's: «not now» (the user, 09.12.2026). (v0.57.2)
- Course cards about 241px wide, three in a row, in the user's Safari screenshot of 07.12.2026: on which page and at what window width? The grids give at least 280px everywhere tried; the card's footer no longer overflows at that width either way (v0.47.0).
- The admin on phones (v0.85.0): a repair without frames. Below 1024px the sidebar is a drawer behind «Меню», with the count of new inquiries. «Запитвания» shows the list or the open inquiry, the tables scroll sideways inside their card, and the dashboard is one column on a phone. The frames (Trello #71–#74) replace it: until then, is this good enough for the office?
- The phone menu's office phone and e-mail (121:1399) aren't in the desktop header: keep them there? [kept] (v0.83.0)
- Dashes (v0.86.0): the admin still takes one, and the site shows what the office types. Refuse – and — as punctuation in the admin's text fields (a message saying what to use), or trust the office? The admin's own tables keep «—» for an empty value [not the site's text].
- The footer (v0.92.0) is a site map: «Езикови курсове» (Курсове, Изпити и сертификати, Курсове с ваучер), «Професионално обучение» (the header's four), «Преводи» (Преводи и легализация, Изпрати документ), «Евро Алианс» (За нас, Проекти, Новини, Контакти); Facebook under the logo, «Политика за бисквитките» in the bottom row. On staging the migration replaced it only if it still read as seeded: if the office had edited it, the log says so and it's theirs to change.
- The free entry-level test (v0.98.0, Trello #81): its frames were proposed on 22.12.2026 and you haven't reviewed them yet. The ticket is on «Английски / Немски за възрастни» (their hero's and FAQ's links lead to it since v0.99.0) and, with both languages, on «Езикови курсове»; the link is on their courses' pages (`docs/screenshots/level-test/`, `docs/screenshots/languages-overview/`). The old addresses `…/Entry-Level-Tests-for-Adults` and `…/Entry-Level-Tests` still go to the wizard's «Тест за ниво»; the card proposes the adults' one → `#vhoden-test` on «Английски за възрастни», the students' one → the students' language page. Not placed (offered on 22.12.2026, not chosen): the homepage (Languages=Two), a test page, the footer.
- «Езикови курсове» lists the languages (v0.99.0), as «Професионално обучение» lists professions, without a frame of its own: the professions' cards and rows. Mirror it in Figma, or draw it? A language page's «Всички курсове по английски» link is gone (the page lists its courses); «С ваучер» and «Онлайн» left the listing.
- The rows' «Записване →» (v0.101.0) is a sand label, not sand text (2.2:1 on white): mirror it in Figma. A language page without a dated course has no link from the listing now (its row opens the wizard), as a profession's page without one: link the row's name to the page?
- A search control in the header and the mobile menu needs a design (PR 18). A dedicated 1200 × 630 sharing image (PR 22). Collect unknown old addresses after launch? (PR 19)

Design questions for the user (the build follows the default in brackets until answered):
- Page 02 Foundations is empty. Was it meant to hold the type and spacing scale? [tokens measured from the components]
- One shape per role (v0.69.0): controls are rounded, labels that aren't controls are square (`--radius-label`). The Course card's date highlight («В ход от …»): a square label [built], or plain text as in Figma (62:229)? Screenshots of both in `docs/screenshots/label-shapes/`.
- Card gap: Figma rows use 24 px, § 6 says 32 px. [24 px, `--gap-cards`; course card grids 32 px, `--gap-course-cards` (the user, 03.11.2026)]
- Home's section titles are plain frames (52/0.96, 38 on mobile), not Section heading instances (52/1, 36 on mobile). [the component, PR 8]
- Focus ring: not in Figma. [3 px brand/primary outline, 2 px offset; sand on navy]
- Control borders: the unchecked checkbox and radio and the off toggle use border/default (#DCE1E7), about 1.3:1 on white and paper. WCAG 1.4.11 asks 3:1 for the parts that show a control and its state, and axe doesn't check this. Proposal: a 1.5 px text/muted border on unchecked boxes and on the off track (5.8:1). [as in Figma, PR 4]
- Buttons: Figma has Default and Hover only. [focus = Hover plus the focus ring; pressed = Hover; disabled = 50% opacity. Avoid disabled buttons where a validation message can explain instead]
- Hover on Chip, Checkbox and Radio card isn't in Figma. [the border turns brand/primary]
- Sand text only on navy: numbers on paper and white are navy, where Figma has sand (decided 01.11.2026, to mirror in Figma).
- Feature cards and Certificate cards have a hover but no destination. [the hover, no link] Drop the hover, or give them destinations? (PR 12)
- Cookie banner: «Само задължителни» is Secondary and «Приеми всички» Primary in the frame; the description says equal weight. [Figma] Make both the same style? (PR 17)
- Translations: «Рамков договор?» has no destination in Figma [the wizard]; link the interpreting note to the wizard? [text only] (PR 14)
- Exams and certificates: should the kind («Изпит за валидиране» …) show on the card, for example on its first line when «Издава» and «Кога» are both empty? [not shown, not designed] (v0.84.0)
- Exams: should the deadline and the place stay beside the link once the results are out? (v0.30.0) About: link the bento's licence tile to «Лицензи»? (v0.39.0)
- «Езици»: «Изпити и сертификати» shows as a sixth tab only from its own link; the phone has the same hero as «Професии» (its mobile frame still has the old one) and keeps the sort (v0.45.0).
- «Педагогически специалисти» (v0.62.0): the Teachers sticker (803:6490) has a soft edge and no white die-cut border, unlike the rest of the set [Figma's image as it is]; the formats' heading highlights «педагогически специалисти» on its own line at every width, at a smaller size where it wouldn't fit [the card]; the lead has no full stop (the frame has one) [the card's quote].
- «Компютърно обучение» v2 (v0.63.0): the steps' numbers are navy where the frame has sand on white [sand text only on navy]; the dashed «Не намирате подходящ курс?» card is centred with a primary button on every page now [the frame's]. On phones (v0.76.0) the wide notebook is our one-column sheet, whose padding and 36px heading differ by a few pixels from the frame's Size=Mobile (34px, so «Компютърно обучение» fits one line there and wraps here) [the component, shared with the professions' pages]; the hero's «Компютърно обучение» wraps where the frame's runs 13px past its column [the column].
- A profession's courses (v0.79.0): Course cards, as the frame has since 10.12 (575:5591), with the course's own sticker (the farmers' wheat) where the frame has the profession's leaf [the user, 11.12.2026; also a course's page hero]; the dashed card's button is Primary where 939:7107 has Secondary [the shared component]; the 390 frame (576:5167) still shows System cards until #59 replaces it [one card per row].
- The sticky header (v0.82.0, the user's request): not in Figma; the tablet header stays whole, 135px of the screen [built]. Shrink it, or let the tablet's top row scroll away?
- News articles (v0.81.0): a cover too small for Figma's banner, or with text in it, shows whole at the top in its own shape, a poster untinted [built, not in Figma]; with fewer than two headings there's no rail: the reading time beside the date, the text under the title, the phone's 4px reading bar under the header at every width (v0.92.2, after «the hairline looks empty») [built, not in Figma]. Staging's article bodies are still the import's before v0.81.0 (each «•» line an H2) until the staging seed runs there.
- A profession's course page: the enrol section stays between the subjects and «Още по професията»; the hero's lead and «Документ» stay the old site's text (v0.43.0).
- «Навигация» (v0.97.15): an opened link's «Води към» row is Payload's plain row, without the box the card's rule had drawn round it by accident (it cut the selects' menus off), and the two lists stay side by side when a link is opened, where the right one dropped under the left [built]. The frame (377:2711) shows the links closed only.
- To mirror in Figma: the homepage hero's collage above the headline on a phone (115:248, v0.101.1); the logo (18:21) and the hero photo (48:184); the header's torn edge as a tile; the footer without the funding notice and as a site map (79:887, v0.92.0); Mobile menu 121:1399 lists the header's links (v0.83.0); the copy without dashes (v0.86.0: the homepage's About lead, the listings' leads); the wizard's «До кога ви трябва?» as a text field with «дд.мм.гггг» (v0.87.0); the deviations listed in the notes of v0.36.0, v0.37.0, v0.39.0, v0.41.0, v0.43.0, v0.45.0, v0.48.0 and v0.49.0 (the History frame's lead still says «над 20 години»).

Content questions from the shell (PR 5; the build uses the default in brackets):
- «EN» in the header and menu: [hidden until English exists]
- Facebook: facebook.com/EvroAlians, from the Figma layer name. [used as is; confirm]
- Header link hover and current page: not in Figma. [sand underline]
- The «Професионално обучение» dropdown and mobile group aren't in Figma. [white panel with card shadow; ▾ as in Figma's selects]

Open since the brief (the default in use):
- Amounts in лв: Bulgaria has used the euro since 01.01.2026. Course prices are converted (the import rules of 02.11.2026 in `docs/decisions.md`). Funded-project amounts: ask whether they show the contracted лв amount, the euro amount, or both; never convert them silently.
- Redirect targets for Language-Certificates, Entry-Level-Tests, Online-Education and Learning (PR 19 uses the proposals of `docs/content-import.md` § 5).
- Uploaded originals keep their EXIF (phone photos can carry GPS). Tints drop it, and `next/image` re-encodes everything it serves, but the original file stays reachable at `/api/media/file/…`. Proposal: strip EXIF from photo and scan originals on upload; logos stay byte-exact.

Not built, for later: the staging seed can't fill an empty database: it creates the farmers' two courses before it links them to their profession, and «Професия» is required (found 17.12.2026; on staging they exist, so the seed updates them); a check after the staging deploy that the site answers, and a CI test that starts the build against the previous release's database (v0.46.2); the «N / max» counter under a text field (v0.34.0); specialties under a profession (v0.40.0); a PDF's first page as the brochure's cover and its page count (v0.41.0); the old addresses and navigation links of a course under a hidden profession (v0.44.0); the checks of «Файлове» for «Медия»'s uploads, and rate limits per account (v0.29.1); the delta crawl of the old site before cut-over (v0.28.0); the anonymous consent counter (PR 20); the tablet widths of the Projects carousels have no frame (v0.37.0).

## 13. When in doubt

Ask the user rather than guess, in the PR description or in chat. Always ask about: infrastructure choices, any change to the agreed URL scheme, any content you can't source, and any deviation from the design.
