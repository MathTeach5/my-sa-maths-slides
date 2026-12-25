# AGENT/INDEX.md — Master Project Map

> Purpose: tell any agent **exactly which files to open** for a task, so the
> whole repo never needs to be read. Every source folder also has its own
> `INDEX.md` with file-level detail.

## Project in one paragraph

`منصة شرائح الرياضيات` — an Arabic RTL Next.js web app for teaching the Saudi
maths curriculum. Content lives in `/vault` (a clone of
[github.com/MathTeach5/my-sa-maths-slides](https://github.com/MathTeach5/my-sa-maths-slides))
organized as `مادة → فصل دراسي → مرحلة → صف (index.json + PDFs + مجلدات الدروس)`.
Each lesson shows **two assets side by side**: the original book PDF
(reference) and an interactive HTML slides player, in two foldable,
splitter-resizable panels with manually-toggled control bars.

## Task → files to read

| Task | Read (in order) |
| --- | --- |
| Author/audit slide collections | `AGENT/SLIDE_RULES.md` (authoring rules), `AGENT/SLIDE_SPECS.md` (content contract), `protocols/slide-protocol.md`, generator + post-pass scripts in `scripts/` |
| GitHub Pages static export | `scripts/build_ghpages.py`, `download/github-pages-site.zip` + its DEPLOY-README.md |
| Generate a lesson slide | `AGENT/protocols/slide-protocol.md` (v2.1), `AGENT/templates/slide-template.html` (v2, official DS), `AGENT/RULES.md` (vault policy), `scripts/add_slides.py --help`; for the التهيئة generator framework see `scripts/gen_tahia/` (reusable slide components: vertical calc, long division, number line, area model) |
| Add/fix a page or UI | `src/app/INDEX.md`, `src/components/<area>/INDEX.md`, `styles/INDEX.md` |
| Add/fix an API | `src/app/api/vault/INDEX.md`, `src/lib/vault/INDEX.md` |
| Change vault reading logic | `src/lib/vault/INDEX.md` (types.ts, reader.ts, paths.ts only — 3 files) |
| Update design | NEVER edit `styles/design-system.css` (official, owner-provided). Read its header; adapt the app via `styles/platform.css` (see SPECS S5 layering) |
| Refresh vault content from GitHub | `AGENT/RULES.md` § vault policy (git pull rules) |
| Deploy / redeploy to the cloud | `AGENTS.md` § Deployment (recipe + limits), `AGENT/CHECKPOINT.md` (live URL) |
| Understand current status | `AGENT/CHECKPOINT.md` |
| Verify product behavior | `AGENT/SPECS.md` (acceptance criteria per feature) |

## Filesystem map (what is where)

```
/
├── AGENTS.md              # entry point (Next.js block + pointer here)
├── AGENT/                 # ← you are here (agent context, specs, rules, checkpoint)
│   ├── protocols/         # slide-protocol.md (player↔slide contract)
│   ├── templates/         # slide-template.html (starter for new slides)
│   └── _temp_md/          # disposable working notes (state tracked in CHECKPOINT)
├── vault/                 # CONTENT BACKEND (git clone of the GitHub repo)
│   ├── رياضيات/…/الصف */  # grade folders: index.json + PDFs + lesson slide folders
│   ├── قدرات/ ، تحصيلي/   # empty placeholders (future subjects)
│   └── index.json         # per grade = the ONLY files an agent needs to read there
├── src/
│   ├── app/               # routes: / (browser), /lesson/[...path] (presentation),
│   │   │                  # /design-system.css (serves official DS to slide iframes)
│   │   └── api/vault/     # tree | lesson | file/[...path]
│   ├── components/
│   │   ├── vault-browser/ # home page browsing UI
│   │   └── lesson/        # LessonView (stage/splitter/bars) + SlidesPlayer + PdfPanel
│   └── lib/vault/         # vault domain: types.ts, reader.ts, paths.ts
├── styles/                # design-system.css (OFFICIAL — never edit)
│                          # + platform.css (app-chrome bridge)
├── scripts/               # dev utilities (add_slides.py — register slides in index.json)
└── download/              # user-facing deliverables (unused by the app)
```

## Vault reading rules (important)

- The vault is **content**, not code. Never read PDFs (binary, 188MB total).
- Per grade folder, `index.json` is the authoritative catalog: chapters →
  items (`id`, `title`, `type`, `pages`, `source` PDF, `folder`, `slides`).
- An HTML slide is only shown if its filename is listed in the item's
  `slides` array (order = play order) AND the file exists in the item's
  `folder`.
- Do NOT create `INDEX.md` or any documentation inside `/vault` — it mirrors
  the GitHub repo. This file is the vault's index.
