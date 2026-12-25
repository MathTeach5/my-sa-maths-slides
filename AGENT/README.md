# AGENT/ — ملفات الوكيل الذكي (AI Agent Context)

This folder is the **operating manual for AI agents** (and humans) working on
this project. It exists so that any future task can be done **without reading
the whole repository**: start here, read only what the task needs, follow the
rules, and leave the trail updated.

## Reading order

| Order | File | Purpose |
| --- | --- | --- |
| 1 | [`INDEX.md`](INDEX.md) | Master map of the project — which files matter for which task. |
| 2 | [`SPECS.md`](SPECS.md) | What the product is and must do (specifications). |
| 3 | [`RULES.md`](RULES.md) | Hard rules: do / don't, naming, conventions, vault policy. |
| 4 | [`CHECKPOINT.md`](CHECKPOINT.md) | Current state: established, next steps, things to check. |
| 5 | [`protocols/slide-protocol.md`](protocols/slide-protocol.md) | The player ↔ slide postMessage contract. **Read before generating any slide.** |
| 6 | [`templates/slide-template.html`](templates/slide-template.html) | Reference implementation of a compliant slide. Copy it as the starting point. |

## Maintenance contract (how this folder stays true)

- **New specification agreed with the owner?** → append to `SPECS.md` (with date, under "سجل المواصفات").
- **New rule agreed?** → append to `RULES.md` (with date, under "سجل القواعد").
- **Finished a work session / feature?** → update `CHECKPOINT.md` (established / next / to-check).
- `protocols/` holds technical contracts (message protocols, file formats).
- `templates/` holds copyable starter files.
- `_temp_md/` holds **temporary** working notes. Anything living there is
  disposable draft; when a note is settled it must move into
  `SPECS.md`/`RULES.md`/`CHECKPOINT.md` and be deleted from `_temp_md/`.
  Its state is tracked in `CHECKPOINT.md`.

## Language convention

Docs here are written in English (the owner's working language) with Arabic
domain terms kept as-is (lesson titles, subjects, UI labels). UI copy inside
the product is Arabic RTL.
