# AGENT/CHECKPOINT.md — Project Checkpoint

> Working state of the project. Update at the end of every work session.
> Last updated: **2026-12-26 (session 6 — zero policy + slide-13 arithmetic + reveal order; SLIDE_RULES/SLIDE_SPECS; GitHub Pages export)**.

## ✅ What is established (تم إنجازه)

1. **Vault integrated** — `MathTeach5/my-sa-maths-slides` cloned to `/vault`
   (336MB incl. `.git`; content 188MB, 291 files, 5 grade collections, 25
   chapters, 281 items). Reader is generic: new subjects (قدرات/تحصيلي)
   appear automatically once they add folders with `index.json`.
2. **Next.js 16.5.3 app** (App Router, TS, RTL Arabic, Cairo + IBM Plex
   Sans Arabic self-hosted) running dev on port 3000.
3. **APIs**: `/api/vault/tree`, `/api/vault/lesson`, `/api/vault/file/[...path]`
   (content types + Range + traversal guard) — all tested.
4. **Home page** `/` — hero + stats + search + subject cards (قدرات/تحصيلي
   as قريباً) + drill-down + chapters accordion + lesson rows + `?p=` deep
   links. **No tagline** (removed session 3): header shows only
   "شرائح الرياضيات".
5. **Lesson page** `/lesson/...` — two foldable panels (slides right / PDF
   left), sliding RTL-aware splitter, **manually-toggled control bars**
   (session 3: top-bar chevron button / floating bottom pill / P key,
   persisted `msp:bars-visible`; bars NEVER hide on their own), fullscreen,
   prev/next lesson, keyboard map, help modal, overview grid, click-to-seek
   progress, autoplay, `?slide&step` URL sync, localStorage persistence.
6. **Slides player + protocol v2.1** — step/slide navigation with
   cross-slide boundaries, protocol fallback for non-compliant slides,
   autoplay, per-slide state restore. Player iframe fixed at 1920×1080 and
   CSS-scaled to the panel. Session 3 hardening: `nextStep` suppressed while
   a slide's `meta` is pending (rapid stepping can no longer skip slides);
   `activity` message is informational (bars are manual now).
7. **OFFICIAL DESIGN SYSTEM** — owner-supplied `design-system.css` installed
   VERBATIM at `/styles/design-system.css` (never edited), served to slide
   iframes by `GET /design-system.css`. Layering: design-system →
   platform.css (app-chrome bridge) → modules/globals.
8. **Slide template + protocol v3** — `AGENT/templates/slide-template.html`
   and `AGENT/protocols/slide-protocol.md`: fixed 1920×1080 canvas +
   `fit()` self-scaling (player iframe = plain 100%×100%, NO platform-side
   scaling — `lesson.module.css` updated), `data-k` reveal system
   (structure-first tables/diagrams), Arabic-Indic digits, computed SVG
   geometry.
9. **FIRST SLIDE COLLECTION — التهيئة — 27 slides, REBUILT in session 4 (v3).**
   `vault/رياضيات/الفصل الدراسي الاول/متوسط/الصف اول متوسط/م01_01_التهيئة/`
   `01_مقدمة.html` … `27_المراجعة_الختامية.html` (same filenames → index.json
   unchanged). Session-4 rebuild answers the owner's feedback: slides
   self-fit ANY window (no more 60% zoom-out), tables appear first as empty
   structure and fill per written step, all digits Arabic-Indic (٠-٩, ٫),
   SVG arrows computed from column grids (exact endpoints), and EVERY
   exercise is now fully solved in its slide (progressive reveal). Contents:
   intro, 4 skill reviews (pv tables), 4 solved examples (17.89+43.20,
   37.45−8.52, 3.5×1.7, 24.6÷2.5 — long division fully drawn), 17 book
   problems each on its own slide with complete solutions (word problem,
   number lines, area models, comma-movement + long division), closing
   review. Generator: `scripts/slides_common.py` + `slides_a.py` +
   `slides_b.py` + `build_slides.py`. QA (`scripts/qa_overflow.py`): 0
   console errors, 0 content overflow on all 27; place-value tables verified
   column-accurate (عشرات آحاد ٫ أعشار أجزاء المئة LTR); self-fit verified at
   760×470; arithmetic re-verified (`scripts/verify_math.py`).
10. **DEPLOYED TO THE OWNER'S CLOUD:**
    **https://sa-maths-slides-ypi4.zai-ai.site** (ZCode Sites, site id
    `2136533449369092096`). Production = Next standalone build + vault
    content (no `.git`, no `.env`). Redeploy: rebuild stage from scratch →
    `node skills/site-deploy/scripts/zcode-site.mjs deploy .zcode-site/stage`
    (see `AGENTS.md`). **Session 3 redeploy DONE and live-verified** (home /
    tree / lesson APIs 200, 27 slides playable, manual bars + no-tagline
    confirmed on production, zero element overflow inside the player iframe).
    **Session 4 redeploy DONE and live-verified** (lesson API 200,
    /design-system.css 200, v3 slide with Arabic-Indic title served). Stage
    note: Next standalone now ships a `.env` — it MUST be deleted from the
    stage or the package check fails.
    Note: the chat preview URL shows only a loading spinner when the sandbox
    dev server is asleep between messages — use the cloud URL.
11. **AGENT system** — README/INDEX/SPECS/RULES/CHECKPOINT,
    `protocols/slide-protocol.md` (v2.1), `templates/slide-template.html`,
    `_temp_md/`, per-directory `INDEX.md` files, root `AGENTS.md`.
12. **Helper scripts** — `scripts/add_slides.py` (register slides),
    `scripts/slides_common.py`/`slides_a.py`/`slides_b.py`/`build_slides.py`
    (v3 generator), `scripts/qa_overflow.py` + `qa_screenshot.py` (QA),
    `scripts/verify_math.py` (arithmetic audit). `gen_tahia*` superseded.

## 🔜 What is next (الخطوات التالية)

1. **Redeploy the cloud with the session-5 polish** (stage vault already
   synced with the fixed 27 slides; run the deploy command from R6) and
   owner re-review. Then the next lesson to generate. Reuse
   `scripts/slides_common.py` components for future collections (generic,
   not lesson-bound).
2. Slide-level nice-to-haves (not promised): slide titles in overview tiles,
   preload next slide, per-lesson resume position, PDF auto-jump to lesson
   pages.
3. Decide with the owner: push generated slides to the GitHub vault repo or
   keep local-only (vault git is dirty by design now).

## 🧪 What needs checking / open questions (يحتاج فحص)

1. **قدرات / تحصيلي structure** — unknown until content is added.
2. **Vault git state is dirty (intentional):** modified
   `الصف اول متوسط/index.json` + untracked `م01_01_التهيئة/` slides (27
   files). Push-to-GitHub policy still open with the owner.
3. **Autoplay speed** fixed at 4s — confirm if a speed selector is wanted.
4. **Native PDF viewer** (browser UI) — confirm acceptable vs. PDF.js.
5. Cloud instance is single (1 vCPU / 1GB), stateless — fine for read-only.
6. Design-system Google-Fonts `@import` inside slides needs internet on the
   viewer's side (falls back to Tahoma). Self-host later if offline needed.
7. Bidi note: horizontal equations with Arabic-Indic digits render in RTL
   visual order (rightmost = first operand) — this is the standard Arabic
   textbook convention produced by the Unicode algorithm; confirm the owner
   likes it (vertical calculations are column-exact and unaffected).

## 📝 `_temp_md/` state (حالة المجلد المؤقت)

- `2026-12-26_initial-build-notes.md` — settled items were moved into
  SPECS/CHECKPOINT over sessions 2-3; remaining open items (قدرات/تحصيلي
  structure, push-to-GitHub policy) are tracked in 🧪 above. Candidate for
  deletion once the owner confirms.
- `2026-12-26_tahia-plan.md` — NOT created; the owner's 27-slide plan lives
  in the chat and is fully encoded in `scripts/gen_tahia/build_a.py` /
  `build_b.py` (self-documenting). No scratch note needed.
- Nothing else pending there.

## Environment quick facts

- Dev: `cd /home/z/my-project && bun run dev` (port 3000; log at `dev.log`).
- Production/cloud: **https://sa-maths-slides-ypi4.zai-ai.site**
  (deploy records in `.zcode-site.json`; stage recipe in `AGENTS.md`).
- Preview check: `node skills/fullstack-dev/scripts/preview-check.mjs --log dev.log`.
- Test URLs: `/` and
  `/lesson/رياضيات/الفصل الدراسي الاول/متوسط/الصف اول متوسط/م01_01_التهيئة`
  (URL-encoded in practice).

## Session 5 addendum (2026-12-26) — polish pass over all 27 التهيئة slides

Owner feedback: arrowheads too large; numbers in solution layouts too small.

Fixed (all 27 files, verified by full-reveal 1920×1080 bounds/overlap scan —
0 issues):

1. **Arrowheads** — every SVG marker switched to
   `markerUnits="userSpaceOnUse"` at 14px (was strokeWidth-scaled ≈32–45px).
2. **Root cause of tiny digits found** — `.vc`/`.ld` never set
   `font-size: var(--vc-fs)/var(--ld-fs)`; digits inherited the 19.2px slide
   base. Now set explicitly; vertical calcs ≈1.25× (62–82px digits, 48px on
   number-line slides 07/12), long divisions ≈1.2× (53–60px; slide 26 kept
   at 50 to fit), pv table digits 47px, area-model cells 49px, abox
   results 48px.
3. **Layout repairs discovered during verification** — `.qbox` was a grid
   stacking its text node and question span into two rows (~137px) and being
   flex-shrunk to 88px with clipped text → now `display:flex` single line +
   `flex-shrink:0` (all slides); number-line SVGs on 07/12 scaled ×0.92.
4. **Scaling discipline (important for future edits)** — when a vc/ld is
   scaled, its overlay arrow SVGs (position:absolute siblings, NOT children)
   must be rescaled by the same cumulative ratio via width/height attrs
   (viewBox unchanged). Done for slides 03–06, 08, 10, 12, 13.
5. Stage vault re-synced with the fixed slides (`.zcode-site/stage/vault/…`);
   cloud redeploy pending (recipe in R6 / session-5 note in 🔜).

Scripts: `scripts/fix_slides_v4.py` (+ repair), inline lxml/Playwright
patches documented in the RULES session-5 entry.

---

## Session 6 (2026-12-26) — owner review round 3 + GitHub Pages

1. **Slide fixes (16 slides touched, `scripts/fix_slides_v6.py`, backup in /tmp):**
   - Zero policy: removed padded/leading zeros from 04, 06, 07, 08, 09, 10,
     11, 12, 14 (kept the REQUIRED zero in 05: 7.9→7.90). Multiplication
     slides needed no change.
   - Slide 13 borrow chain corrected: ٥→٤ (not ٤→٣), carry cell ١٤,
     result tenths ٦ — الناتج ٢٧٫٦٩.
   - Reveal order: vc carry/result cells now appear on their computing
     steps (04/05/06/07/08/10/11/12/13/14); long-division items in
     22–26 shifted to their own written steps; s23/s24 abox → k6; s25 dot
     at k4 + verify card k5. QA: 0 overflow / 0 console errors on all 27;
     screenshot walk verified (13, 23, 25).
2. **New AGENT docs:** `SLIDE_RULES.md` (authoring rules from ALL feedback
   rounds, SR1–SR4 + log) and `SLIDE_SPECS.md` (التهيئة 27-slide content
   contract + QA contract). RULES/SPECS logs updated.
3. **GitHub Pages static export** — `scripts/build_ghpages.py`:
   staging copy → static-mode patches (NEXT_PUBLIC_STATIC_BASE base path,
   fileUrl→direct static file, data JSONs pre-generated by
   `bun scripts/export_data.ts` into public/data, generateStaticParams for
   all 281 lesson pages, api routes removed, output:export + basePath
   /my-sa-maths-slides + trailingSlash) → verified end-to-end with a local
   repo-layout simulation (home + lesson + player + slide iframe OK).
   Deliverable: `download/github-pages-site.zip` (site at repo root +
   design-system.css + content-to-add/<lesson slides with RELATIVE
   design-system link> + DEPLOY-README.md). Cloud deployment unchanged.
4. **Pending:** PDFs for lessons (placeholders kept); regenerating data
   JSONs is required whenever vault content changes (documented in the zip
   README).
