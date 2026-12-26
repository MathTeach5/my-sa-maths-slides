# AGENT/RULES.md — Project Rules

> Hard rules for anyone (human or AI) changing this project. Append-only log
> at the bottom ("سجل القواعد"). When the owner states a new rule, add it
> there with the date.

## R1 — Language & UI

1. All UI copy is **Arabic**, the app is **RTL** (`dir="rtl"`, `lang="ar"`).
   Keep Arabic names/folders as-is (never transliterate vault paths).
2. Forward = left in this app (RTL reading order): next-step buttons/keys
   point/act leftward (Space/← = forward). Never "fix" this to LTR.
3. Latin digits in UI counters (consistent with index.json titles).

## R2 — The vault (`/vault`)

1. The vault is a **clone of the GitHub repo** — treat it as the content
   database. Never write documentation files (`INDEX.md`, notes) inside it;
   its per-grade `index.json` files are its index.
2. Runtime code treats the vault **read-only**. The website never mutates it.
3. Adding slides to a lesson = (a) create the lesson folder if missing
   (folder name = item `folder`/`id`), (b) write self-contained HTML files
   into it, (c) **register the filenames in the item's `slides` array in
   `index.json` in play order** — a slide not listed never shows. Prefer
   `python3 scripts/add_slides.py` for step (c).
4. Pulling upstream content: `git -C vault pull` — then re-verify
   `index.json` shape; local slide additions may need re-applying if
   upstream rewrites the same index.json (resolve conflicts keeping both:
   upstream items + local slides arrays).
5. Never read PDF files (binary). Never commit vault internals to the outer
   project repo; the vault keeps its own git history.

## R3 — Slides (generated content) — v3 architecture (session 4)

1. Every slide is a **single HTML file** linking the official design system
   (`<link rel="stylesheet" href="/design-system.css">` FIRST) and using ONLY
   its `deck`/`slide`/`slide__content` structure and `ds-*` components. No
   other external deps.
2. **Canvas v3:** the slide is a FIXED **1920×1080** board that scales
   ITSELF via `fit()` (`scale(min(vw/1920, vh/1080))`, centered absolutely
   with `margin:-540px 0 0 -960px`). The player iframe is plain 100%×100% —
   **the platform never scales slides**. Copy the mandatory canvas-lock CSS
   block from `AGENT/templates/slide-template.html` (pinned px type tokens +
   re-pinned media queries) — it guarantees identical rendering at any size.
3. **Reveal system:** revealable elements carry `data-k="n"` (appear at step
   n, `k <= step`); `steps: N = max(data-k) + 1`. Tables, diagrams and
   vertical calculations must be visible as **empty structure at step 0**;
   their contents carry `data-k` and appear together with the matching
   written step.
4. Every slide MUST implement `AGENT/protocols/slide-protocol.md` (announce
   `meta`, handle `next/prev/goto/reset/hello`, emit `state`, forward
   `activity`).
5. **Digits:** all numbers in slide content are Arabic-Indic (٠-٩) with the
   Arabic decimal separator ٫ — enforced by the build-time arabicizer in
   `scripts/slides_common.py` (text nodes only; never attributes/JS).
6. **SVG geometry:** arrows/curves (carry, borrow, number-line hops, comma
   movement) are computed from fixed-width character-column positions —
   never hand-guessed coordinates.
7. **Place-value tables are dir=ltr** with physical column order
   عشرات آحاد ٫ أعشار أجزاء المئة (left→right) so they match how the number
   is written.
8. New slides start from `AGENT/templates/slide-template.html` and are
   produced ONLY by the generator scripts (`scripts/slides_common.py`,
   `slides_a.py`, `slides_b.py`, `build_slides.py`).
9. When the owner asks for a slide, read the lesson's source PDF pages
   (range in `pages`) for the reference content first.

## R4 — Code

1. Next.js App Router + TypeScript; styles via `styles/design-system.css`
   (the OFFICIAL owner-provided system — **never edit it**) +
   `styles/platform.css` (app-chrome bridge: platform-only + derived tokens,
   shared app classes) and CSS Modules per component. **No Tailwind or other
   utility frameworks.**
2. New platform tokens/classes go into `platform.css`, never into
   `design-system.css`, never duplicated in modules. Never re-declare an
   official token with a different value — official palette always wins.
3. CSS Module class names are **camelCase** and referenced as
   `styles.fooBar` (Next.js CSS Modules export names as written — kebab-case
   names require bracket access; project convention is camelCase).
4. Icons are inline SVGs in `src/components/icons.tsx` (stroke-based,
   `currentColor`). Icons inside buttons/links get `pointer-events: none`
   automatically via the platform layer.
5. API routes stay thin: logic lives in `src/lib/vault/`. Vault paths in
   URLs are percent-encoded; always `decodeURIComponent` on receipt and
   re-join with `/`.
6. Every new folder in `src/`, `styles/`, `scripts/`, `AGENT/` gets an
   `INDEX.md` describing its files (what to read, what to skip).
7. After any change: `bun run dev` must stay clean (no console errors);
   run the preview check before reporting done.

## R5 — AGENT folder hygiene

1. New spec → append to `SPECS.md` log; new rule → append to `RULES.md` log
   (both with date). Never silently rewrite history — append or amend
   sections, keep the log entries.
2. End of a work session → update `CHECKPOINT.md`
   (established / next / to-check / `_temp_md` state).
3. `_temp_md/` is disposable scratch. Settled content moves into the proper
   file and the scratch note is deleted.

## R6 — Deployment (cloud)

1. The durable public URL is the ZCode Sites deployment
   (see `AGENTS.md` § Deployment). The chat preview URL is dev-only and
   sleeps between sessions — never treat a spinner on the preview as an app
   bug; check the cloud URL first.
2. Redeploy = rebuild the stage from scratch (`.next/standalone` +
   `.next/static` + `styles/design-system.css` + vault content WITHOUT
   `.git` and WITHOUT any `.env`), `check`, then `deploy`.
3. Package limits (200MB packed / 400MB unpacked / 20k files) — the vault's
   `.git` (149MB) never goes into a package.
4. After a successful deploy: verify `/`, `/api/vault/tree`, a lesson page
   and `/design-system.css` on the live URL; update `CHECKPOINT.md`.


---

## سجل القواعد (append-only)

- **2026-12-26** — Initial rule set (R1–R5) established at project build.
- **2026-12-26 (جلسة ٢)** — R3 rewritten for protocol v2 (official design
  system, 1920×1080, no slide-side scaling); R4 updated for the
  design-system/platform layering (official file never edited); R6 added
  (cloud deployment rules).

- **2026-12-26 (جلسة ٣)** — UI rules from owner: (1) لا شعار/سطر تعريفي تحت
  اسم المنصة في الترويسة — الاسم فقط «شرائح الرياضيات». (2) أشرطة التحكم
  لا تختبئ تلقائياً أبداً؛ إظهارها/إخفاؤها يدوي فقط (زر في الشريط العلوي
  + زر عائم أسفل الشاشة + مفتاح P). Slide-content rule: كل مسألة غير
  محلولة في الكتاب تحصل على شريحة مستقلة بنصها وأرقامها، ولا تُعرض
  إجاباتها في الشرائح (المعلم يكشفها) — الأمثلة المحلولة فقط تُظهر
  النواتج. Generated slides are always produced by versioned generator
  scripts in `scripts/` (never hand-written one-offs) so collections can be
  regenerated and audited.
- **2026-12-26 (جلسة ٤)** — Owner reversed the session-3 answer-hiding rule:
  **unsolved exercises ARE now solved progressively in their slides** (full
  worked solution; still one problem per slide, original order). Rules above
  (R3 v3): self-fitting 1920×1080 canvas (player does no scaling),
  `data-k` reveal with structure-first tables/diagrams, Arabic-Indic digits
  everywhere in slides, computed SVG arrow geometry, dir=ltr place-value
  tables in textbook column order.
- **2026-12-26 (جلسة ٥)** — Owner review of the rebuilt collection, fixes
  applied to all 27 slides:
  1. **Arrowheads:** SVG markers must use `markerUnits="userSpaceOnUse"` at
     ~14px (never strokeWidth-scaled — with stroke 3.5–4.5 they rendered
     ~32–45px, far too large).
  2. **Number size:** `.vc`/`.ld` MUST set `font-size: var(--vc-fs)/
     var(--ld-fs)` explicitly (they previously inherited the 19.2px slide
     base — the root cause of "tiny numbers"). Vertical-calcs scaled ~1.25×,
     long divisions ~1.2×, pv/am table digits bumped (47/49px).
  3. **Scaling discipline:** when scaling a vc/ld construct, scale its
     overlay arrow SVGs (width/height attrs, viewBox unchanged) by the SAME
     cumulative ratio — SVG children of the wrapper are NOT inside `.vc`, so
     they never inherit the scale automatically.
  4. **`.qbox` must be `display:flex` (single line) with `flex-shrink:0`** —
     as a grid its text node + number span stack into two rows (~137px),
     squeezing the layout and clipping the question.
  5. Fit rules: exercise slides with a number line keep `--vc-fs` ≈ 48–54;
     slide 26's long division stays at `--ld-fs: 50`. Any layout change must
     re-verify: full-reveal bounds/overlap scan of `.slide__content` children
     at 1920×1080.
- **2026-12-26 (جلسة ٦)** — Owner review round 3: (1) لا أصفار مضافة/استهلالية
  إلا عند الضرورة الرياضية (سياسة صفرية موثقة في SLIDE_RULES.md SR1-4).
  (2) تصحيح سلسلة الاستلاف في الشريحة ١٣ (٥→٤، ١٤، الناتج ٢٧٫٦٩) — كل رقم
  وسيط يجب التحقق منه برمجياً. (3) مزامنة ترتيب الظهور: نص الخطوة وعنصر
  الرسم الخاص بها في الخطوة نفسها (انظر SLIDE_RULES.md SR2). ملفات مرجعية
  جديدة: **SLIDE_RULES.md** و**SLIDE_SPECS.md**.
- **2026-12-26 (جلسة ٧)** — **نطاق عمل الوكلاء (AI agents scope):**
  الوكيل ممنوع من تعديل أي شيء في الموقع نفسه (ملفات `_next/`، `lesson/`،
  `index.html`، `data/`، ملفات التطبيق/البناء). عمله الوحيد: **توليد وتعديل
  ملفات الشرائح HTML فقط** داخل مجلد الدرس المعني في الـvault + تسجيلها في
  `index.json` الخاص بالدرس، وفق `SLIDE_SPECS.md` و`SLIDE_RULES.md` و
  `protocols/slide-protocol.md`. إعادة بناء الموقع/النشر مسؤولية المالك
  (تُعاد الترجمة/التوليد خارج نطاق الوكيل).
- **2026-12-26 (جلسة ٨)** — **الموقع أصبح Vanilla (بدون بناء):** أُعيد بناء
  الموقع بـ HTML/CSS/JS خالص (مجلد `vanilla/` → يوضع محتواه في جذر
  المستودع) — لا Next.js ولا ملفات مُجمَّعة. التوجيه بالهاش
  (`#/lesson/<مسار>`)، والبيانات تُجلب وقت التشغيل من `tree.json` ومن
  `index.json` الخاص بكل درس (مع `?v=` لتعطيل التخزين المؤقت).
  **إضافة شريحة جديدة =** وضع ملف HTML في مجلد الدرس + تسجيله في `slides`
  بـ`index.json` — **لا يحتاج أي بناء**. `tree.json` يُعاد توليده
  (`python3 tools/build_tree.py`) فقط عند تغيّر بنية المجلدات (صف/كتاب
  جديد)، لا عند إضافة شرائح. **روابط CSS في الشرائح:** عند التصدير
  لمستودع GitHub Pages تُحوَّل إلى مسار نسبي لأن المسار المطلق
  `/design-system.css` يعطي 404 على مواقع المشروع.
