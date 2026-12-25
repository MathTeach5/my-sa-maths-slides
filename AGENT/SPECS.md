# AGENT/SPECS.md — Project Specifications

> Specifications of **what** the product is and must do. Append-only log at
> the bottom ("سجل المواصفات"). When the owner agrees on a new spec, add it
> there with the date and update the relevant section.

## S1 — Product identity

- **Name:** منصة شرائح الرياضيات (Maths Slides Platform).
- **Language / direction:** Arabic, RTL (`<html lang="ar" dir="rtl">`).
- **Audience:** maths teachers in Saudi Arabia presenting lessons in class.
- **Content backend ("the vault"):** the GitHub repo
  `MathTeach5/my-sa-maths-slides`, cloned into `/vault`. The site treats it
  as read-only at runtime.

## S2 — Content model (the vault)

Hierarchy (as given by the owner):

```
رياضيات/الفصل الدراسي الاول/
    متوسط/الصف اول متوسط | الصف ثاني متوسط | الصف ثالث متوسط
    ثانوي/الصف الاول الثانوي | الصف الثاني الثانوي
قدرات/        (placeholder — empty for now, structure TBD when content arrives)
تحصيلي/       (placeholder — empty for now, structure TBD)
```

- A folder containing `index.json` is a **collection** (grade book). Folders
  above it are **groups**. The reader is generic: any new subject that adds
  folders + `index.json` appears automatically.
- `index.json` (per collection):
  `{ version, language:"ar", direction:"rtl", description?, book?, chapters:[{ title, items:[…] }] }`
- Item: `{ id, title, type, pages?, source (PDF file), folder (slides dir), slides:[HTML filenames in play order] }`
- Item `type` taxonomy: درس، تهيئة، اختبار، معمل، استكشاف، توسع، مراجعة، دليل، مرجع، مقدمة، فصل.
- **Each lesson has exactly two assets:** the original PDF (`source`) — the
  reference — and its HTML slides (`folder` + `slides` list).
- Slides are **independent self-contained HTML files** (no server rendering,
  no build step). The `slides` array is the single source of truth: listed +
  existing on disk = playable.

## S3 — Pages

### S3.1 — Home `/` (vault browser)

- Hero with live stats (books, chapters, lessons, slides) + search box
  (matches lesson title/type/id across all grades, ≥2 chars).
- Subject cards: رياضيات active; empty subjects (قدرات، تحصيلي) shown
  disabled with "قريباً" badge.
- Drill-down: subject → semester → level → grade (collection view) with
  breadcrumb; deep-linkable via `?p=<vault path>`.
- Collection view: book title + stats; chapters as accordions (first open);
  lesson rows show: number badge, title, type chip (color per type), pages
  range, slides count chip (or "بلا شرائح بعد"), and link to the lesson.
- URL updates via `history.replaceState` while drilling (shareable).

### S3.2 — Lesson presentation `/lesson/<subject>/…/<collection>/<itemId>`

- Two panels side by side, **slides player on the right** (inline-start in
  RTL — primary), **original PDF on the left** (reference).
- **Splitter** between panels: drag to resize (pointer capture; RTL math:
  slides panel width = `(right − x) / width`), keyboard arrows ±2% (Home/End
  = min/max), double-click resets to 55%. Range 15–85%. Persisted in
  `localStorage` (`msp:split-pct`).
- **Foldable panels:** each panel collapses via its corner button or the top
  bar toggles. A collapsed panel leaves a labeled edge rail to reopen.
  At least one panel always stays open. Persisted (`msp:slides-collapsed`,
  `msp:pdf-collapsed`). A lesson missing one asset auto-collapses that panel.
- **PDF panel:** native browser viewer (iframe, same-origin file API, HTTP
  Range supported), "open in new tab" corner action.
- **Slides panel:** the player (S4).

### S3.3 — Control bars (manual toggle)

- **Top bar:** logo + breadcrumb (grade · lesson), panel toggles (active
  state), prev/next lesson (with tooltips), hide-bars toggle, help,
  fullscreen, home.
- **Bottom bar (transport):** overview grid button, prev/next slide, prev/next
  step, counters (`شريحة n / N`, `خطوة k / K` when K>1), progress bar with
  slide-boundary ticks and click-to-seek (RTL-aware), autoplay play/pause.
- **Bars never hide on their own** (changed 2026-12-26 from auto-hide to
  manual, per owner request). The teacher toggles them explicitly: the
  top-bar chevron button, the floating pill ("أشرطة التحكم") that appears at
  the bottom while hidden, or the `P` key. State persists in localStorage
  (`msp:bars-visible`). The floating corner actions follow the bars. The
  slide protocol `activity` message is still delivered but currently ignored
  (informational, protocol v2.1).

### S3.4 — Keyboard map (documented in-app, help modal)

| Key | Action |
| --- | --- |
| Space / Enter / ← | خطوة للأمام (forward step — RTL: left = forward) |
| → | خطوة للخلف |
| ↓ / Page Down | الشريحة التالية |
| ↑ / Page Up | الشريحة السابقة |
| Home / End | أول / آخر شريحة |
| O | شبكة الشرائح (overview) |
| F | ملء الشاشة |
| P | إظهار / إخفاء أشرطة التحكم |
| Esc | إغلاق النوافذ |

### S3.5 — Overview modal ("شبكة الشرائح")

Grid of 14rem 16:9 tiles, each a live scaled iframe (`1920×1080` scaled
`0.1146`), current slide highlighted teal; click jumps to that slide.

### S3.6 — URL state

`?slide=N&step=M` (1-based) updated via `replaceState`; restored on load →
shareable deep position.

## S4 — Slides player behavior

- Plays the lesson's `slides` list in order; each slide in a same-origin
  iframe (keyed by URL → fresh load per slide).
- **Step semantics:** step 0 = initial state; each `next` reveals the next
  fragment until the slide's last step; stepping past the last step moves to
  the next slide (step 0); stepping back before step 0 goes to the previous
  slide at its **last** step. Slides that don't implement the protocol are
  treated as single-step (still navigable).
- **Autoplay:** advances one step every 4s; stops at the very end (restarts
  from the beginning if pressed at the end).
- Progress = global step position across all slides.
- Communication follows `AGENT/protocols/slide-protocol.md`.

## S5 — Design system

- **`/styles/design-system.css` is the official owner-provided slides design
  system (installed 2026-12-26, verbatim, never edited).** It is the single
  source of truth for palette, typography, radii, shadows and slide geometry
  (1920×1080 canvas, `deck`/`slide`/`slide__content`, `ds-*` components).
- **Layering (load order matters):**
  1. `styles/design-system.css` (official, first) — on every platform page
     via `layout.tsx`.
  2. `styles/platform.css` (app-chrome bridge, second) — platform-only
     tokens (spacing `--ds-sp-*`, font sizes `--ds-fs-*`, z-index, layout,
     motion) plus DERIVED tokens the official file doesn't define
     (`--ds-bg`, `--ds-surface`, `--ds-primary-strong/soft/ink`,
     `--ds-type-*` chips…), all mapped onto the official palette. It never
     re-declares an official token with a different value.
  3. Component layout in CSS Modules (`*.module.css`) + `globals.css`,
     consuming tokens only. No utility framework (no Tailwind).
- **Slides never see the platform layer:** each slide is an independent HTML
  file that links `<link rel="stylesheet" href="/design-system.css">` —
  a dedicated route (`src/app/design-system.css/route.ts`) serves the file
  from disk so slide iframes and the platform share one copy.
- **Slide canvas:** the player iframe is fixed at 1920×1080 and CSS-scaled to
  the panel; slides contain no scaling code (protocol v2).
- Typography on platform pages: Cairo (headings) + IBM Plex Sans Arabic
  (body) — the same families the official system imports — self-hosted via
  `next/font`.

## S6 — APIs

| Endpoint | Purpose |
| --- | --- |
| `GET /api/vault/tree` | Full vault tree: groups + collections with stats and full item lists. |
| `GET /api/vault/lesson?path=<collection>/<itemId>` | Lesson detail: slide URLs (existing only), PDF URL, trail, prev/next. |
| `GET /api/vault/file/<vault-relative-path>` | Raw file serving (PDF/HTML/…) with content types + Range support; path-traversal safe. |
| `GET /design-system.css` | Serves the official design system from `/styles/design-system.css` to slide iframes (single copy for platform + slides). |

---

## سجل المواصفات (append-only)

- **2026-12-26** — Initial specification set (S1–S6) written from the
  owner's brief: RTL Arabic site, vault = cloned repo, lesson page with two
  foldable panels + sliding splitter, PDF + independent HTML slides
  registered in index.json, step/slide navigation in auto-hide bars,
  design-system.css as the design source, AGENT folder system.
- **2026-12-26 (جلسة ٢)** — Owner supplied the official `design-system.css`
  (slides design system, 1920×1080 canvas). Installed verbatim at
  `/styles/design-system.css`; `styles/platform.css` added as the app-chrome
  bridge; new route `GET /design-system.css` serves it to slide iframes;
  slide protocol v2: slides link the design system and drop internal scaling
  (player renders 1920×1080 iframes and scales them); template + demo slide
  rebuilt on the official system. Platform palette switched from the
  temporary teal/amber stand-in to the official textbook palette
  (blue/teal). `allowedDevOrigins` added for the chat.z.ai preview host.
  Deployment to the owner's cloud on chat.z.ai requested and done
  (see CHECKPOINT for the URL).
- **2026-12-26 (جلسة ٣)** — Owner edits: (1) removed the home-page tagline
  "منصة دروس الرياضيات للتعليم السعودي" (header now shows only
  "شرائح الرياضيات"); (2) control bars switched from auto-hide to a
  **manual toggle** (top-bar chevron + floating pill + P key, persisted as
  `msp:bars-visible`) — protocol v2.1: `activity` message kept but
  informational. Player hardening: `nextStep` is suppressed while a slide's
  `meta` is still pending so rapid stepping can't skip slides. **First real
  slide collection generated:** 27 slides for التهيئة (الصف الأول المتوسط،
  الفصل الأول — الجبر والدوال) from the owner's detailed plan — one slide
  per unsolved book problem (17 problems: 5 جمع، 4 طرح، 4 ضرب، 4 قسمة) plus
  intro, 4 skill reviews, 4 solved examples and a closing review; 119
  fragments / 146 player states; built by `scripts/gen_tahia_slides.py`
  (framework in `scripts/gen_tahia/`); demo slide removed; registered via
  `scripts/add_slides.py`.
- **2026-12-26 (جلسة ٤) — Slide architecture v3 + slide-content rules.**
  Owner feedback: layouts/dimensions broke (content needed ~60% browser
  zoom-out), table digits ran the wrong way, reveal timing didn't match the
  written steps, digits weren't Arabic, some SVG arrows had wrong
  start/end points, and unsolved exercises must now be SOLVED in the slides.
  Response:
  1. **v3 canvas architecture** (replaces the v2 player-side scaling): each
     slide is a fixed 1920×1080 canvas that scales ITSELF (`fit()`) to any
     container (player iframe 100%×100%, standalone window, overview tiles).
     Typography pinned to px; design-system media queries re-pinned to
     desktop values — slides look identical everywhere and can never be cut.
  2. **Reveal by `data-k`** (replaces `.frag` ordering): any element with
     `data-k="n"` appears at step n; tables/diagrams/calcs are visible as
     EMPTY STRUCTURE at step 0 and their contents fill in with the matching
     written step.
  3. **All digits Arabic-Indic (٠-٩) + ٫** in slide content (enforced by a
     build-time HTML arabicizer that rewrites text nodes only).
  4. **SVG geometry rule:** every arrow/curve (carry, borrow, number-line
     hop, comma movement) is computed from fixed-width character columns —
     exact start/end points, verified in-DOM.
  5. **Every exercise slide now shows the complete worked solution**
     (supersedes the session-3 rule that hid exercise answers; the owner
     reversed it). One problem per slide and original book order unchanged.
  6. All 27 التهيئة slides rebuilt (same filenames, index.json unchanged) by
     the new generator `scripts/slides_common.py` + `slides_a.py` +
     `slides_b.py` + `build_slides.py`; QA: 0 console errors, 0 content
     overflow on all 27 at final step; tables verified column-accurate
     (عشرات آحاد ٫ أعشار أجزاء المئة left→right); self-fit verified down to
     a 760×470 window. Protocol doc → v3; template → v3.
- **2026-12-26 (جلسة ٦)** — مواصفة محتوى المجموعات توثّقت في
  **SLIDE_SPECS.md** (خريطة شرائح «التهيئة» الـ27 + عقد QA)، وقواعد التأليف
  في **SLIDE_RULES.md**. سياسة الأصفار: صفر مطلوب فقط عند اختلاف عدد المنازل
  العشرية في الجمع/الطرح؛ لا صفر استهلالي أبداً؛ الضرب بلا محاذاة.
