# Motion and behaviour

Figma's design context does not reliably carry motion or behaviour, so implement everything here from this file. Values marked **spec** are approved. Values marked **proposed** fill a gap; use the Figma value instead if the relevant frame or variant has one, and note in the PR which you used.

## 1. Tokens

Put these in `src/styles/tokens.css` next to the colour tokens and use them everywhere. No magic numbers in components. What moves on each page today, and what the motion pass (Trello #46) proposes, is `docs/motion-audit.md`.

| Token | Value | Status | Used for |
|---|---|---|---|
| `--motion-button` | 150ms | spec | Button hover, focus, press |
| `--motion-card` | 250ms | spec | Course, program and feature card hovers |
| `--motion-news` | 350ms | spec | News photo clearing to full colour |
| `--motion-landing` | 850ms | spec ("about 0.85 s") | One-time landing motion |
| `--ease-out` | `cubic-bezier(0.22, 1, 0.36, 1)` | proposed (spec says ease-out) | Landing and hovers |
| `--ease-pop` | `cubic-bezier(0.34, 1.56, 0.64, 1)` | spec ("a slight overshoot", Trello #45) | A sticker popping in |
| `--motion-lift` | 200ms | spec (Trello #45) | A sticker straightening under the pointer |
| `--motion-reveal` | 300ms | spec (Trello #45) | Text fading up after its art |
| `--motion-pop` | 350ms | spec (Trello #45) | A sticker popping in |
| `--motion-settle` | 600ms | proposed | A short piece of line drawn, a plane landing |
| `--motion-draw` | 1400ms | spec ("about 1.4 s", Trello #45) | A row of the History line (§ 12) |
| `--section-rise` | 24px | spec ("16–24 px", Trello #46) | A section fading up as it comes into view |
| `--section-stagger` | 60ms | spec ("about 60 ms", Trello #46) | Between a revealed section's parts |
| `--reveal-rise` | 16px | spec (Trello #45) | The distance text fades up after its art |
| `--reveal-stagger` | 200ms | proposed | Between a sticker and its text |
| `--consent-delay` | 600ms | proposed | The cookie banner waits for the landing motion |
| `--landing-rise` | 30px | spec ("about 30 px") | Copy fade-up distance |
| `--landing-stagger` | 120ms | proposed | Delay between copy, art and badge |
| `--strip-height` | 56px | spec | Language strip (the partner logos' strip is 96px, as in Figma) |
| `--strip-speed` | 18 (px/s) | spec | Both strips |

## 2. One-time landing motion

**Spec:** one landing motion per page. Copy fades up about 30 px; the hero art settles: the sticker drops into the panel and the badge turns in from −40°. Ease-out, about 0.85 s. Nothing loops except the strips and the globe.

- **When:** once per page load, on first render of the hero. It never replays on scroll, on re-render, or when the page is restored from the back/forward cache. (Interpretation of "one-time"; if the user wants once per session instead, it is a one-line change in `lib/motion.ts`.)
- **Sequence (proposed timing):**
  1. 0 ms: hero copy (headline with highlighter, lead, buttons) from `opacity: 0; transform: translateY(var(--landing-rise))` to rest.
  2. 120 ms: hero art. The sticker drops into the panel from above to its resting position and rotation.
  3. 240 ms: the badge / count bubble from `rotate(-40deg); opacity: 0` to its resting `rotate(-8deg)`.
- **Start values:** read them from the «Prototype · … landing (not a template)» frames and from `Course visual` `Pose=Intro` (86:416). Resting values come from the template frames.
- **Implementation:** CSS keyframes with `animation-fill-mode: both`, no JavaScript. Server-rendered HTML animates on its own, so there's no flash and no dependency on hydration.
- **LCP guard:** never fade the LCP element in from `opacity: 0` (on the homepage that is likely the hero photo). Animate the copy and the art only, and confirm the LCP element in the Lighthouse report for each page.
- **Reduced motion:** none of this runs. Everything renders in its resting state.
- **Sections below the first screen** (the homepage: the user, 03.11.2026; every page: Trello #46, 08.12.2026): one reveal, once, the first time a section comes into view: its parts fade up 24 px (`--section-rise`) over `--motion-landing`, 60 ms apart (`--section-stagger`; the fifth and later together). `.revealItems` on the element whose children are the parts (the heading, then the cards), or `.revealCopy` then `.revealArt` (the About island), with `RevealOnScroll` inside the section (`landing.module.css`). This needs JavaScript: a section is hidden only after the script has found it off screen, so without JavaScript, already on screen or with reduced motion it simply shows. Revealed: the homepage's sections, the inquiry band, «Предстоящи курсове» on a programme page, a programme page's sections (cards, steps, figures, FAQ, locations), About's statement, Standards, licences, documents and projects, the Projects carousels, a course's «За курса», profession link and more courses, a profession's notebook, benefits and «Как да се включите», the news grid and «Още новини», Contact's offices and locations. Still: heroes (they have the landing motion), legal text, an article's body, tables (subjects, groups, exams, the teachers' programmes, a profession's courses), forms (the wizard, «Изпратете документ» on Translations, search), the language strip and the footer. (Before v0.51.0 the homepage's reveals rose 30 px, 120 ms apart.)

## 3. Language strip and partner logos

**Spec:** thin (56 px) and slow, about 18 px/s (one pass about 48 s). Pauses on hover. Partner logos move at the same speed.

- Duration is computed from the measured width of one set of items: `duration = width / 18` seconds. Set it as a CSS custom property from a small `ResizeObserver`, so the speed stays at 18 px/s whatever the content length or viewport.
- Seamless loop: render the item list twice and translate by exactly one set width. The duplicate set is `aria-hidden="true"` and `inert`.
- Animate `transform: translate3d()` only. Use `will-change: transform` only while the strip is on screen.
- Pause (`animation-play-state: paused`) on hover, on `:focus-within`, and while the strip is off screen (`IntersectionObserver`).
- **Accessibility:** WCAG 2.2.2 requires a way to pause moving content that lasts more than 5 s, and hover isn't available to keyboard or touch users. Add a small pause/play button with a label from `messages/*.json`. If Figma has no such control, add one in the design language and list it in the PR as a deviation for the user to approve.
- The language names are live text, each in its own language, with sand dots between them (Figma), not an image. Partner logos are images with alt text (the partner name).
- **Reduced motion:** the strips don't move. The content stays visible as a static row (wrapping on mobile).

## 4. Homepage hero globe

**Spec:** turns only while the page scrolls, about 0.22° per px, eased, and stops when scrolling stops. Halftone world: navy land, sand Europe, Bulgaria marked; dots smaller toward the edge. A tiny canvas script that redraws only during scroll.

Reference implementation: `docs/reference/globe-demo.html` (copied from the approved live demo). Port its drawing and scroll logic into `components/visuals/Globe`. Its values:

| Parameter | Value |
|---|---|
| Land data | 360 × 180 mask, 1° cells, 2 bits each: 0 sea, 1 land, 2 Bulgaria. Base64 in the demo (21.6 kB; 16.2 kB raw, about 1.8 kB gzipped). |
| Europe | lat 34° to 72°, lon −12° to 42° (land there is drawn sand) |
| Start rotation | −24° |
| Rotation per scroll px | 0.22° (target = −24 − scrollY × 0.22) |
| Easing | each frame `current += (target − current) × 0.12`; stops when the gap is under 0.05° |
| Tilt | 0.42 rad, north tipped toward the viewer so Europe sits on the face |
| Dot grid | hexagonal; spacing `d = max(6, size / 46)`; row height `d × 0.866` |
| Dot radius | land `0.4d`, Bulgaria `0.5d`, sea `0.16d`, each × `(0.45 + 0.55 × z)` so dots shrink toward the edge |
| Colours | land and Bulgaria brand/primary-strong (#183169); Europe brand/accent (#C0AA81); sea `rgba(24, 49, 105, 0.13)` |
| Pixel ratio | `min(2, devicePixelRatio)` |

Production changes from the demo:

- **Light only.** The demo has dark-mode colour values for the chat preview; the site has no dark mode, so drop them. Read colours from the token custom properties.
- **Redraw only while scrolling and only while visible.** Attach the passive scroll listener only while the globe is in view (`IntersectionObserver`); no `requestAnimationFrame` loop runs when the page is still.
- **Size:** the script is about 3.2 kB raw (about 1.5 kB gzipped). Ship the land mask as a static binary asset with a long cache lifetime instead of inline base64, or inline it if that measures better.
- **Loading:** the globe is decoration. Load it after first paint so it never competes with LCP, and reserve its box so there's no layout shift.
- **Semantics:** the canvas is `aria-hidden="true"`. The bubble on it («7» + «ЕЗИКА») is HTML text from i18n, not drawn on the canvas.
- Drop the demo's scroll hint; it was only for the demo.
- **Reduced motion:** draw once at −24° and never attach the scroll listener.

## 5. Hovers

**Spec:** course cards lift and their sticker tilts; news photos clear to full colour; program cards straighten; feature cards turn from white to navy. Buttons 0.15 s, cards 0.25 s, news 0.35 s.

| Element | Effect | Duration | Values |
|---|---|---|---|
| Button (18:30) | colour change per the Hover variant | `--motion-button` | from Figma |
| Course card (62:229) | card lifts; sticker tilts | `--motion-card` | from a hover variant if one exists; else proposed `translateY(-6px)` with a deeper shadow, sticker `rotate(+6deg)` from rest |
| News card photo (62:240) | duotone layer fades to full colour | `--motion-news` | tint layer opacity → 0 |
| Program cards (homepage) | straighten | `--motion-card` | rotation → 0deg |
| About island (homepage) | the polaroid straightens; the sticker tilts like a course card's | `--motion-card` | polaroid 4° → 0°; sticker −4.2° → 5°, 1.107×, up and right; on hovering the art |
| Feature card (129:348) | white → navy | `--motion-card` | background brand/primary, text text/on-brand |
| About photos | clear to full colour where the design says so | `--motion-news` | as news |

- All hover effects sit inside `@media (hover: hover) and (pointer: fine)`. Touch devices don't get stuck hover states.
- Keyboard: `:focus-visible` on the card's link produces the same visual state as hover, plus the focus ring.
- A whole card is one link (a single `<a>` with the stretched-link pattern). No nested interactive elements inside a card link.
- Transition `transform`, `opacity`, `background-color`, `color` and `box-shadow` only. Never transition layout properties.
- **Reduced motion (proposed):** keep colour and opacity changes (they help orientation), drop the lift, tilt and straighten movement.

## 6. Reduced motion, summarised

With `prefers-reduced-motion: reduce`:

- no landing motion; everything renders at rest;
- strips don't move; content stays visible;
- the globe is drawn once and stays still;
- hovers keep colour and opacity changes and lose movement (proposed);
- smooth scrolling (logo to top, anchor links) becomes instant.

Playwright covers this with `reducedMotion: 'reduce'` on every page (definition of done, `CLAUDE.md` § 9).

## 7. Cookie consent

**Spec:** banner on first visit with equal-weight «Само задължителни» and «Приеми всички», plus «Настройки» for categories. Essential is always on; functional, statistics and marketing are off by default. The choice is stored for 6 months. «Настройки на бисквитките» in the footer reopens it. Consent Mode v2 for any Google tags.

- **Figma:** Cookie consent 223:398 (`View=Banner/Settings/Mobile`); first-visit prototype 224:3391 (desktop) and 226:3826 (mobile).
- **Equal weight:** the two main buttons have the same size, style prominence and position weight. No pre-ticked boxes, no dark patterns.
- **Storage:** a first-party cookie `ea_consent`, value `{ v, ts, functional, statistics, marketing }`, `Max-Age=15552000` (180 days), `SameSite=Lax`, `Secure`, `Path=/`. `v` is the consent version: bump it when categories or vendors change, and the banner asks again.
- **Before consent:** no non-essential cookie is set and no non-essential script runs. Verify in Playwright by asserting the cookie jar and network requests on first load.
- **Consent Mode v2:** before any Google tag loads, set defaults to `denied` for `ad_storage`, `ad_user_data`, `ad_personalization`, `analytics_storage`, `functionality_storage` and `personalization_storage`; `security_storage` is `granted`. On a choice, call `gtag('consent', 'update', …)`: statistics → `analytics_storage`; marketing → `ad_storage`, `ad_user_data`, `ad_personalization`; functional → `functionality_storage`, `personalization_storage`.
- **Proposed: basic mode.** Google tags don't load at all until statistics consent is given (instead of advanced mode's cookieless pings). The client's current site runs tracking without consent; basic mode is the clean break. The user decides (`docs/measurement.md`).
- **Retention:** no cookie lives longer than 12 months. GA4's own cookies default to 2 years, so set `cookie_expires` to at most 31536000 seconds in the GA4 config.
- **Reopening:** the footer button opens the Settings view as a dialog with focus trapped inside, `Esc` to close, and focus returned to the footer button.
- The banner doesn't block reading the page and isn't a modal. The Settings view is a modal dialog.

## 8. Links and in-page actions

- **Logo:** links to the homepage. On the homepage it scrolls to the top (smooth; instant with reduced motion) and moves focus to the top of `main`.
- **Every card and button has a destination.** A Playwright test crawls each page and fails on any `<a>` without `href`, any `href="#"`, and any button without a handler.
- **In-page actions are `<button>`s:** «Копирай адреса», the strips' pause, wizard steps, the cookie settings.
  - The two course listings' tabs, chips and «Покажи още курсове» are links (Trello #39): each view of a listing has its own address, the server renders it, and the page works without scripts. They don't scroll the page (`scroll={false}`).
  - «Копирай адреса» copies the office address with the Clipboard API and announces success through a polite live region.
- Homepage program cards: «Изпити и сертификати» goes to the certificates section of the language pages; «Компютърни курсове» goes to the Computer courses page.

## 9. Contact wizard

**Spec:** 3 steps + done. The topic is preselected from the page the visitor came from.

- **Figma:** Contact wizard 100:518 (Step 1, 2, 3, Done); Contact page 119:1795 / 121:1145.
- **Preselection:** every CTA that leads to the wizard carries the topic in the link, e.g. `/contact-us?tema=prevodi` (route names per the agreed URL scheme). Don't rely on `document.referrer`. Unknown or missing topic → no preselection.
- Each step is validated before moving on. Errors appear next to the field and are announced. Moving to a step moves focus to its heading. The step indicator says «Стъпка 2 от 3» to screen readers.
- Back keeps entered data. Leaving the page with unsent data doesn't need a confirm dialog.
- Translation topics include the document upload (`docs/cms-schema.md` § Inquiries).
- Spam protection without third-party cookies: a honeypot field, a minimum time-to-submit check and server-side rate limiting per IP.
- Submission goes to `POST /api/inquiry` (a route that reads the form as it arrives, v0.97.14; a server action until then). The Done step shows only after the server confirms the inquiry was stored.
- Events: `wizard_start`, `wizard_step`, `wizard_submit`, `document_upload` (`docs/measurement.md`).

## 10. Page counter (translations)

Removed in v0.24.0 (the user, Trello card #15): the client publishes no prices, so a page count gave the visitor a number without a price, and it counted the source text while agencies charge by the finished translation. The price section lists what the price depends on and sends the visitor to the wizard («Поискай оферта»). Figma's Page counter (173:378) isn't built.

## 11. Search

**Spec:** the query is highlighted in results; filter tabs Всичко / Курсове / Страници / Новини with counts.

- **Figma:** Search 219:2913 / 226:2920; Search field 217:358; Search result 217:368.
- The search page reads `?q=` and the tab from the URL, so results are shareable and the back button works.
- Matches are wrapped in `<mark>` (styled per Figma).
- Tabs are a proper tablist with counts in their accessible names.
- Empty query: show the field only. No results: say so and suggest the main sections (from Figma; if Figma has no empty state, propose one in the PR).
- Index and ranking: `docs/cms-schema.md` § Search.

## 12. About: the History journey

**Spec** (the user, 08.12.2026, Trello #45; Figma 766:627 / 766:738 has no motion of its own): once, when it comes into view; nothing loops.

- **From 1024px** (four milestones to a row): a row's line draws itself from its start to its end in 1.4 s with `--ease-out`, revealed by a clip so the dots stay round. As the line reaches a milestone its sticker pops in (scale 0.6 → 1, from −12° to its resting tilt, 0.35 s with a slight overshoot, `cubic-bezier(0.34, 1.56, 0.64, 1)`), and its year and text fade up 16 px over 0.3 s, 0.2 s after the sticker. The paper plane flies in along the last stretch and settles as the line ends. With more than four milestones each row does this when it comes into view, and the turn to the next row fades in at the end of its row.
- **Below 1024px** (the line down the left): each milestone appears when 30% of it is in view: the line draws down to it (0.6 s), then its sticker and its text as above. After the last one the line runs on to the plane.
- **Hover** (wide screens, `hover: hover`): a milestone's sticker straightens and lifts 4 px, 0.2 s; back on leave.
- A milestone already on screen when the page loads doesn't move (as the section reveals of § 2). `prefers-reduced-motion`: everything is in place, no motion. Without JavaScript everything is visible: a milestone is hidden only while the script holds it for its moment (`JourneyReveal`, `data-in="waiting"` → `"shown"`).
- When the line reaches each milestone is computed from the ease-out curve (`stopDelays` in `src/lib/journey.ts`; a unit test keeps its curve the same as `--ease-out`).

## 13. What opens (Trello #46, step 4)

**Spec** (the motion pass, 08.12.2026; not in Figma): what opens arrives in one short motion; what closes goes at once, so nothing is ever in the way.

- **Modal dialogs** (the mobile menu, the cookie settings, a project's details, a document's scan): fade up 16 px (`--reveal-rise`) over `--motion-card`, with the backdrop fading in. One rule in `globals.css` for every `dialog[open]`.
- **The header's dropdown:** its panel fades down 8 px over `--motion-button`; in the mobile menu it fades in place.
- **A FAQ answer:** fades in over `--motion-card`. Its height isn't animated: nothing below it slides, so no layout shift.
- **The Projects carousels' progress bar** moves and resizes with a transform (it animated `left` and `width`).
- Not built, each for a reason in `docs/motion-audit.md`: a fade for the cards a tab or a chip swaps in (they'd also fade at the first paint, where a card can be the LCP element), the wizard's steps (the focus moves to the new step's heading at once: a fade under it would lag behind the screen reader), the Contact globe's arrival.
- `prefers-reduced-motion`: none of it.

## 14. Small things (Trello #46, step 5)

- The page hero's headline (News, Contact) rises as every other hero's does (`.rise`: a transform only, so the headline is painted at once).
- About's «А» bubble turns in from −40°, as every count bubble (it turned from +40°).
- A licence or document scan straightens, and its tape settles, only where motion is welcome; with reduced motion its shadow still deepens. The tape moves with `translate`, not `top`.
- An article's contents rail changes colour over `--motion-button` as the reading moves on.
- Focus rings and the skip link never animate: a focus ring must not lag behind the keyboard.
- *(v0.80.0)* A course's hero headline rises too, as on every other hero.
- *(v0.80.0)* The header's links and the «Професионално обучение» button: the underline is always there, transparent, and its colour fades in over `--motion-button` on hover, on keyboard focus and for the current page (the audit's «grows in» would need a drawn line in place of the text's underline; a fade keeps the same underline). At once with reduced motion.
- *(v0.80.0)* The homepage's About island: while its button has keyboard focus, the polaroid straightens and the sticker lifts as under the pointer (§ 8 of CLAUDE.md: keyboard focus gets the hover's state).

## 15. About: the «в цифри» pinboard

**Spec** (the user ticked it in `docs/motion-audit.md` § 3, 09.12.2026; Trello #42's card: «tiles drop in once with a stagger»): as the board comes into view, its tiles drop onto it one after another, 60 ms apart (`--section-stagger`), in the list's order: each falls 28 px, a little larger and turned 5° further, and lands with its own tilt over `--motion-settle` with the slight overshoot of `--ease-pop`. Once; a board already on screen at load doesn't move; nothing with reduced motion or without JavaScript (`RevealOnScroll`). About now has two signature moments, the History line and this board: the user's choice over the audit's one per page.

## 16. Signature moments ticked on 09.12.2026

The user ticked these in `docs/motion-audit.md` § 3; each runs once, as its section comes into view, and not at all with reduced motion or without JavaScript.

- **Translations:** the dropzone of «Изпратете документ» settles onto the page like a sheet put on a desk: from 14 px above and turned 2°, over `--motion-settle` with `--ease-pop`. The rest of that section stays still (it's a form). The frame's dropzone has no tape, so nothing else moves.
- **Contact:** the pins drop onto the two maps from 12 px above, over `--motion-pop` with `--ease-pop`, half a landing after the cards begin to fade up. Only on the Contact page (`data-pins="drop"`); the same cards on Translations keep still pins, so that page has one moment, not two.

## 17. Signature moments chosen on 09.12.2026

The user left the remaining proposals of `docs/motion-audit.md` § 3 to Claude Code («make autonomous decisions about where to add motion», skipping the pages about to be reworked). One per page, each once, none with reduced motion or without JavaScript; all hang on the section's existing `RevealOnScroll`, except the news page's, which is part of the landing motion.

- **A language page:** as the certificates come into view, each seal is stamped on: from 1.3× and 6° further round, over `--motion-pop` with `--ease-pop`, half a landing after its card begins to fade up.
- **A profession's page and its course:** as the brochure comes into view, the two sheets behind the cover fan out from under it over `--motion-settle`.
- **Farmers:** as the checklist comes into view its rows arrive one after another, 60 ms apart, 10 px from the left. The boxes stay empty: they are what to bring, not what is done (the audit's «ticks draw in» would have invented ticks).
- **News:** once the lead story has risen into place, its tape is pressed on (from 12 px above, a little larger), from 1024px, where the tape shows.
- **Not built:** Vouchers (the steps' numbers), until the programme pages' rebuild (Trello #51, #52) has landed in the same styles; Computer courses and Teachers (being rebuilt); Home, a course page, Projects and 404, which already have theirs. Settled in v0.80.0: § 20.

## 18. «Компютърно обучение»: the windows (v0.63.0)

The hero's art is two drawn windows (895:1338). On landing the front window settles into place: from 5% higher and −4° to its −1.5°, with the landing's duration, easing and stagger; the count bubble turns in as on every programme hero. The back window, the tape and the pointer are still. The voucher steps' window comes in with its section's reveal and has no motion of its own. With `prefers-reduced-motion` nothing moves.

## 19. «Педагогически специалисти»: the chalkboard (v0.65.0)

The hero's art is a chalkboard over a ruled sheet (911:1533). On landing the board settles into place as the computer page's front window does (§ 18): from 5% higher and −4° to its −1.5°; the bubble turns in. The sheet and the tape are still. The formats' board comes in with its section's reveal; the chalk text is never animated (it is the content). With `prefers-reduced-motion` nothing moves.

## 20. The motion pass, finished (v0.80.0, 11.12.2026)

The user left the rest of the pass to Claude Code («ill let u have freedom to choose with the motion pass»). What the audit had left open is settled here; `docs/motion-audit.md` § 3 and its open questions say the same.

- **The voucher island** (Vouchers, Computer courses, and «Езици» under «С ваучер»): once the window has risen into place, the pointer glides in from 56 × 44 px to the lower right onto the window's corner and clicks: a short press to 0.86 about its tip, then back. `--motion-settle` plus `--motion-pop` with `--ease-out`, starting half a landing after the window. The window's steps are its content: they come with the section's reveal and nothing more. Once; nothing with reduced motion or without JavaScript, where the pointer sits on the corner. The audit's proposal (the steps' numbers turning in like the hero's bubble) no longer fits: since the rebuild the numbers are plain navy figures, not bubbles.
- **Teachers:** none more. The chalkboard settles on landing (§ 19) and the chalk is the content; the 29 programmes are a long list, which stays still.
- **Computer courses:** the island's pointer above; the hero's windows settle on landing (§ 18). The audit's torn index cards left the page in its rebuild.
- **Home, a course page, Projects, 404:** none more, as the audit proposed: each already has its own (the globe, the sticker's drop, the folder, the scrap).
- **A sticky header:** no. It would cover the torn edge's shadow on every section, and no frame has one. *Since v0.82.0 the header stays at the top, at the user's request (11.12.2026): § 21.*
- **Phones:** the same motion as on a desktop. No hero copy or image waits for a script, so the mobile LCP doesn't move.
- **An article's reading bar** keeps following the scroll with reduced motion: it shows where the reader is, it isn't an animation.

## 21. The sticky header (v0.82.0, 11.12.2026)

The user: «sticky header». No frame has one; the motion pass had said no (§ 20).

- The header stays at the top of the screen at every width, all of it: 64px on a phone, 135px for the tablet's two rows (744–1139px), 82px on a desktop (`--header-height` in `globals.css`). The page passes under its torn edge and shadow. No motion: it doesn't shrink, hide on the way down or come back on the way up.
- Links within a page land below it: `scroll-padding-top` on the page adds its height to every target's own `scroll-margin-top`. The browser scrolls a Tab stop clear of it in the same way.
- An article's contents rail sticks under it, 32px below. The phone's reading bar runs along its bottom, on its white just above the torn edge (Figma's «fixed under the header»; under the edge it showed through the tear's gaps).
- Above the page's own layers, under the cookie banner and the dialogs (the mobile menu is a dialog, in the top layer).

