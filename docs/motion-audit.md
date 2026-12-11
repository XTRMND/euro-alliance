# Motion audit

Trello #46 (the user, 08.12.2026), step 1: what moves on every template today, and what the motion pass proposes. Read from the code at v0.49.0 and from Figma (pages 03 Components, 04 Templates desktop, 05 Templates mobile). The spec is `docs/motion.md`; this file is the plan and is updated as each step ships.

**Figma has no motion of its own.** No layer on pages 03–05 has keyframes or an animation style (`hasMotion`), and `get_motion_context` returns nothing for the templates, the marquees, the globe, the Course visual or the Program hero art. The only motion material is the «Prototype · … landing» frames (the landing motion's start states, 16 at 1440 and 14 at 390) and Course visual's `Pose=Intro`. So the card's rules and `docs/motion.md` decide how things arrive; Figma decides how they look once they have.

The same motion runs at 1440 and at 390 unless a row says otherwise: the landing motion and the reveals don't depend on the width, and hovers exist only where there is a pointer.

## 1. Tokens (step 1, v0.50.0)

Every duration, delay and easing in the site's styles is a token of `src/styles/tokens.css` (`docs/motion.md` § 1 has the table). Step 1 added `--ease-pop`, `--motion-lift`, `--motion-reveal`, `--motion-pop`, `--motion-settle`, `--motion-draw`, `--reveal-rise`, `--reveal-stagger` and `--consent-delay`, and replaced:

| Where | Was | Now |
|---|---|---|
| The History journey | 0.2s, 0.25s, 0.3s, 0.35s, 0.5s, 0.6s, 0.8s, 1.2s, 1.4s, 16px, its own overshoot curve | the tokens above (the phone's plane lands in 0.6s, was 0.5s) |
| The cookie banner | a 600ms delay | `--consent-delay` |
| Search field, tabs and results | the keyword `ease-out` | `--ease-out`, as everywhere else |

What stays a number, and why:
- `linear` on the two strips: a loop at a constant speed has no easing to name.
- The globe's constants (`src/components/visuals/globe/rotation.ts`: 0.22° per px, the 0.12 lerp) and `STRIP_SPEED` (`src/lib/motion.ts`): arithmetic in scripts, each beside its spec; `journeyDraw` and `easeOut` in `src/lib/journey.ts` are kept equal to their tokens by a unit test.
- Distances and angles inside a keyframe (a sticker dropping from 38% above, a tilt from −4°): they belong to one drawing, not to a scale.
- Three heroes set their own `--landing-rise` (Home 20px, language pages 36px, the news feature 60px): as their Prototype frames have it.
- The admin (`src/components/admin`): outside this pass.

## 2. What moves today, and what's proposed

**Step 5 shipped in v0.53.0:** the page hero's headline, About's bubble, the document scans with reduced motion, the contents rail (`docs/motion.md` § 14). Left for later, built in v0.80.0: the course hero's headline, the About island's polaroid on keyboard focus, the header links' underline (a fade of its colour).

**Step 4 shipped in v0.52.0:** the dialogs, the dropdown, the FAQ answers and the Projects progress bar (`docs/motion.md` § 13). Left out, with the reason there: the fade of swapped cards, the wizard's steps, the Contact globe.

**Step 2 shipped in v0.51.0:** every «Step 2» row below is built (`docs/motion.md` § 2 lists the sections that reveal and those that stay still). The «Today» column is the state at v0.49.0.

«Landing» is the one-time motion of § 2 of `docs/motion.md`; «reveal» the one-time fade-up of a section below the first screen. B, C and N are the button (150ms), card (250ms) and news (350ms) hovers. «—» means nothing moves.

### The shell (every page)

| Part | Today | Proposed |
|---|---|---|
| Header | Not sticky; nothing changes on scroll. Links underline at once; the button B | Step 4: stays unstuck (a sticky header would cover the torn edge's shadow on every section: ask first). The underline grows in, B |
| «Професионално обучение» dropdown | Opens and closes at once; the caret turns, B | Step 4: the panel fades down 8px, B; closes at once |
| Mobile menu | A modal dialog, opens and closes at once | Step 4: the sheet fades up, C, with its backdrop; closes at once |
| Inquiry band, footer | — (the button B) | Step 2: the band's copy and button reveal. The footer stays still |
| Cookie banner | Fades up 20px after the landing motion; leaves at once. The settings dialog opens at once; the toggle slides, B | Step 4: the settings dialog fades up, C |
| Skip link, focus rings | At once | Stay at once: a focus ring must never lag |
| Smooth scrolling | In-page links scroll smoothly; not with reduced motion | — |

### Home

| Section | Today | Proposed |
|---|---|---|
| Hero | Landing: the headline rises, the copy fades up, the globe, photos, tapes and the bubble settle. The globe turns with the scroll | — |
| Language strip | Moves at 18 px/s, pauses on hover, focus and its button | — |
| «Предстоящи курсове» | Reveal: heading, tabs, cards. Cards: shadow, sticker and bubble, C. Tabs swap the cards at once | Step 4: the swapped cards fade in, B |
| Inquiry band | — | Step 2 |
| Programme index | Reveal. Cards straighten, C | — |
| About island | Reveal: copy, then art. The polaroid straightens under the pointer | Step 5: the same on keyboard focus of its link |
| «Изпратете документ» | Reveal. The dropzone tints while a file is over it | — |
| News | Reveal. Photos clear, N; on a phone the middle card clears | — |
| Partners | Reveal. The strip moves | — |

### «Езици» and «Професии» (the listings)

| Section | Today | Proposed |
|---|---|---|
| Hero | Landing: copy, headline, the visual (tape, sticker on «Професии»), flags, bubble | — |
| Tabs, chips, cards | Tabs and chips B. A tab, a chip and «Покажи още» re-render the list at once | Step 4: the new cards fade in, B (those already shown don't move) |
| Inquiry band | — | Step 2 |

### A course page

| Section | Today | Proposed |
|---|---|---|
| Hero | Landing: the copy fades up as one block (the headline doesn't rise), the sticker drops, the tape settles, the bubble turns in | Step 5: the headline rises as on every other hero |
| Details | — | Still: a table of facts |
| «За курса» (a profession's course) | The brochure's front sheet lifts, C | Step 2: the notebook and the brochure reveal. Signature: see § 3 |
| Subjects, groups | — | Still: tables |
| Enrol (the wizard) | Controls B. Steps swap at once | Step 4: a step's content fades in, B; the progress bar's segment fills, C |
| The profession's link, more courses | Card shadow C; the carousel scrolls smoothly | Step 2: reveal |
| Enrol bar (below 1024px) | Fixed to the bottom, still | — |

### A language page

| Section | Today | Proposed |
|---|---|---|
| Hero | Landing: copy, headline, the notebook art turns in from −4° | — |
| Upcoming courses | Cards C | Step 2: reveal |
| Features, textbook systems, certificates | Feature cards turn navy, C; certificate cards lift their seal, C | Step 2: each section reveals, its cards a stagger apart |
| FAQ | Opens and closes at once; + / − swaps | Step 4: the answer fades in, B (no height animation: no layout shift) |
| Inquiry band | — | Step 2 |

### Vouchers, teachers, farmers, computer courses, translations (the programme pages)

| Section | Today | Proposed |
|---|---|---|
| Hero | Landing: copy, headline, sticker, tape, bubble | — |
| Upcoming courses | Cards C | Step 2: reveal |
| System cards, steps, index cards, features, figures, price factors | — (feature cards C) | Step 2: each section reveals, its cards a stagger apart |
| Teachers' programmes, the farmers' checklist | — | Still: long lists and tables |
| Projects (farmers) | — | Step 2: reveal |
| «Изпратете документ» (translations) | The dropzone tints | Stays still: it's a form |
| FAQ columns, locations (translations) | FAQ at once; the map's attribution at once | Step 4 for the FAQ; step 2 for the location cards |

### A profession's page

| Section | Today | Proposed |
|---|---|---|
| Hero | Landing: copy, headline, the visual, bubble | — |
| The profession's courses | — | Still: a table |
| Notebook and brochure | The brochure lifts, C | Step 2: reveal |
| Benefits, funding band, «Как да се включите», exams | — (the sample document straightens, C) | Step 2: the benefits and the index cards reveal; the exams table stays still |

### News and an article

| Section | Today | Proposed |
|---|---|---|
| News: hero | — | Step 5: the headline rises, as on every hero |
| The feature | Landing: rises 60px. Title, photo and shadow, N | — |
| «Всички новини» | Photos clear, N. Page numbers B | Step 2: the grid reveals |
| Article: hero | Landing: date, headline and cover | — |
| Article: contents, body | The contents rail follows the scroll (colour, at once); the reading bar follows the scroll | Still: text. Step 5: the rail's colour change, B |
| «Още новини» | Photos clear, N | Step 2: reveal |

### About and Projects

| Section | Today | Proposed |
|---|---|---|
| About: hero | Landing: copy, headline, the torn window settles, the «А» bubble turns in (from +40°: the spec's other bubbles turn from −40°) | Step 5: the bubble turns in from −40°, as the others |
| Subnav | The current item follows the scroll, B | — |
| История | The journey (Trello #45): the line draws itself, stickers pop in, text fades up, the plane lands | — (the page's signature moment) |
| «В цифри» | — | Waits for Trello #42 (the pinboard) |
| «Обучили сме…» | — | Step 2: the statement, then the polaroids |
| Стандарти | — | Step 2: the tiles, a stagger apart |
| Licences, documents | A scan straightens and its tape moves, C (also with reduced motion) | Step 2: reveal. Step 5: no movement with reduced motion; the tape moves with `translate`, not `top` |
| Projects (two cards) | — | Step 2: reveal |
| Projects page: hero | Landing: copy, headline, the folder drops, the bubble turns in | — |
| Projects page: the two carousels | Arrows B; smooth scrolling; the progress bar slides (its `left` and `width`, C) | Step 2: each carousel reveals. Step 4: the bar moves with `transform` |
| Project details | A modal dialog, at once | Step 4: fades up, C |

### Contact, search, the policies, 404

| Section | Today | Proposed |
|---|---|---|
| Contact: hero | — | Step 5: the headline rises |
| The wizard and the globe | As on a course page; the globe appears and leaves at once as the wizard's height changes | Step 4, as on a course page; the globe fades in, C |
| Offices, locations | — | Step 2: reveal |
| Search: hero, tabs, results | Headline rises, the field fades up. Tabs B; a tab hides the other results at once; results tint, C | Stays: results must be there at once |
| Policies | Landing: headline. The contents rail as on an article | Still: legal text |
| 404 | Landing: headline, copy, the torn scrap | — |

**Sections that stay still, in short:** legal text, an article's body, tables (subjects, groups, exams, teachers' programmes, the profession's courses), forms (the wizard's fields, «Изпратете документ» on Translations, search), the footer.

## 3. Signature moments (step 3): one per page at most

Built only when ticked. On 09.12.2026 the user ticked About, Translations and Contact, then left the rest to Claude Code, skipping pages about to be reworked: the language page, the profession page, Farmers (as rows arriving, not ticks) and News were built in v0.61.1 (`docs/motion.md` § 17); Vouchers waits for the programme pages' rebuild; Computer courses and Teachers are being rebuilt. Nothing here loops, everything runs once on entering the view, and none of it with reduced motion.

- [x] **About:** the History line draws itself (Trello #45, v0.49.0).
- [x] **About:** the «в цифри» tiles drop in with their tilt. Built in v0.58.0 with the pinboard (`docs/motion.md` § 15).
- [x] **Home:** already has two (the hero's landing and the globe). None more (v0.80.0).
- [x] **A language page:** the certificate cards' seals stamp in (scale 1.3 → 1, a 6° turn, `--motion-pop`) as the section reveals.
- [x] **Vouchers:** the steps' numbers turn in one after another (−40° → −8°), as the hero's bubble does. Since the rebuild the numbers are plain figures in a browser window: instead the window's pointer glides onto its corner and clicks, wherever the voucher island is (v0.80.0, `docs/motion.md` § 20).
- [x] **Teachers:** the figures' count up is *not* proposed (numbers that change are hard to read and are official figures); instead the figure cards' tape settles, as the Course visual's does. The rebuild took the figure cards away: none more, the hero's chalkboard settling on landing (v0.80.0).
- [x] **Farmers:** the EU logo strip stays still (publicity rules); the checklist's ticks draw in, one a stagger after another.
- [x] **Computer courses:** the index cards' torn top edges slide in 8px from under the card. The rebuild took the index cards away: the voucher island's pointer is its moment (v0.80.0).
- [x] **Translations:** the dropzone's paper and tape settle (a 2° turn), as a sheet put on the desk. Built in v0.59.0 (`docs/motion.md` § 16).
- [x] **A profession's page and its course:** the brochure's sheets fan out (the back sheet turns 3° further) as the section reveals.
- [x] **A course page:** already has the sticker's drop. None more; its headline now rises as every hero's (v0.80.0).
- [x] **News:** the feature's tape settles after the photo rises.
- [x] **Projects:** a carousel's first card's logo strip stays still; the count bubble in the hero already turns in. None more (v0.80.0).
- [x] **Contact:** the map pins drop onto the location cards (from 12px above, `--motion-pop`). Built in v0.59.0 (`docs/motion.md` § 16).
- [x] **404:** already has the scrap. None more (v0.80.0).

## 4. Found on the way (for step 5)

- With reduced motion the licence and document scans still straighten and their tape still moves (a transition, which the global rule doesn't stop); the brochure's sheet and the dropdown's caret jump without a transition, which is fine.
- `border-color` is transitioned on buttons, chips, checkboxes, radio cards and tabs; `box-shadow` on five cards; `left`, `width` and `top` on the Projects progress bar and the document's tape. Colours and shadows don't move the layout; the three layout properties go to `transform` (steps 4 and 5).
- The article's reading bar follows the scroll with reduced motion too: it's a position indicator, not an animation. To confirm.
- The About island's polaroid straightens for the pointer but not for the keyboard.

## Open questions

Settled in v0.80.0 (the user left them to Claude Code, 11.12.2026; `docs/motion.md` § 20):
- How far to go: quiet and consistent, at most one signature moment per page (About keeps its two, the user's choice). Nothing scroll-linked beyond the globe and the History line.
- No sticky header.
- Reveals on phones: the same as on a desktop.
- The article's reading bar follows the scroll with reduced motion too (§ 4).
