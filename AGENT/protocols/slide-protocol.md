# Slide Protocol — عقد الاتصال بين المشغّل والشريحة

> **Version 3 (2026-12-26 — v3 canvas architecture).** Each slide is a
> **fixed 1920×1080 canvas that scales itself** (`fit()` inside the slide) to
> whatever box contains it — the player iframe, a standalone browser window,
> or an overview tile. The platform performs **no scaling at all**; slides
> look identical everywhere and can never overflow their frame.
> The player (`src/components/lesson/SlidesPlayer.tsx`) and every generated
> slide MUST follow this contract. Slides are loaded in a **same-origin
> iframe**; communication uses `window.parent.postMessage` /
> `iframe.contentWindow.postMessage` with `"*"` target.

## Transport rules

- Player → slide messages carry `source: "mathslides-player"`.
- Slide → player messages carry `source: "mathslides-slide"` (the player
  ignores anything else, and only trusts messages whose `event.source` is
  the main player iframe — preview iframes are ignored).
- All messages are plain JSON-serializable objects.

## Player → slide (verbs)

| Message | Meaning |
| --- | --- |
| `{ source:"mathslides-player", verb:"hello" }` | Sent on iframe load. The slide must reply with `meta` (+ `state`). |
| `{ …, verb:"next" }` | Advance one step (reveal next `data-k` level). |
| `{ …, verb:"prev" }` | Go back one step. |
| `{ …, verb:"goto", step: n }` | Jump to 0-based step `n` (clamped by the slide). |
| `{ …, verb:"reset" }` | Return to step 0. |

## Slide → player (types)

| Message | Meaning |
| --- | --- |
| `{ source:"mathslides-slide", type:"meta", steps: N, title?: string }` | Announce the slide: `N` = total step states (≥1). **Sent proactively on load AND in reply to `hello`.** |
| `{ source:"mathslides-slide", type:"state", step: n }` | Report the current 0-based step after every change. |
| `{ source:"mathslides-slide", type:"activity" }` | User activity inside the slide, throttled (~200ms). Informational — the platform's control bars are **manual toggle** (since 2026-12-26) and currently ignore it. |

## Step semantics (v3 — `data-k`)

- Every revealable element carries `data-k="n"`; the JS toggles class `on`
  for all elements with `k < step`. Step `0` = base state only. Elements may
  share the same `k` (a written step and its visual elements reveal together).
- `steps: N` announced in `meta` = `max(data-k) + 1`.
- The slide NEVER navigates to another slide — cross-slide boundaries are
  the player's job.

## Slide requirements (v3 canvas)

- **Official design system is mandatory:** every slide links it as the FIRST
  stylesheet — `<link rel="stylesheet" href="/design-system.css">` — and is
  built from its classes (`deck` / `slide` / `slide__content` + `ds-*`).
  Never copy or inline the design system; never edit `/styles/design-system.css`.
- **Canvas lock (mandatory, copied from `AGENT/templates/slide-template.html`):**
  - `.slide` is a fixed **1920×1080** board (`width:1920px; height:1080px;
    aspect-ratio:auto`), `transform-origin:center`, inside a centered
    full-size `.deck`.
  - Design-system typography tokens are pinned to px values
    (`--ds-text-*`), and the design system's responsive media queries are
    re-pinned to desktop values — the canvas scale is handled ONLY by
    `fit()`, never by viewport media queries.
  - `fit()` sets `transform: scale(min(vw/1920, vh/1080))` on `.slide`,
    also on window resize. The slide therefore always fits its container:
    player iframe (100%×100%), standalone window, or overview tile.
- Structure:

  ```html
  <main class="deck" dir="rtl">
    <section class="slide">
      <div class="slide__content"> … ds-* components … </div>
    </section>
  </main>
  ```

- `<html lang="ar" dir="rtl">`. Fonts come from the design system (Cairo /
  IBM Plex Sans Arabic / STIX Two Math). Numbers use the `.num` stack
  (`STIX Two Math` → `IBM Plex Sans Arabic`) so Arabic-Indic digits render
  consistently.
- **All digits are Arabic-Indic (٠-٩) with the Arabic decimal separator ٫.**
- **Reveal rule (pedagogical):** tables / diagrams / vertical calculations
  are visible as **empty structure from step 0**; their contents (digits,
  points, arrows, partial products…) carry `data-k` and appear together
  with the matching written step.
- **SVG geometry rule:** every arrow/curve (carry, borrow, number-line hop,
  comma movement) is drawn from coordinates computed off fixed-width
  character columns — never hand-guessed — so start/end points are exact.
- **Solutions rule:** every exercise slide shows the COMPLETE worked
  solution (no empty workspaces); one problem per slide, original book order.
- Reference implementation: `AGENT/templates/slide-template.html` and the
  generated collection
  `vault/رياضيات/…/م01_01_التهيئة/*.html` (generator:
  `scripts/slides_common.py`, `scripts/slides_a.py`, `scripts/slides_b.py`,
  `scripts/build_slides.py`).

## Minimal compliance checklist for a new slide

- [ ] Links `/design-system.css` first + canvas-lock CSS block (v3).
- [ ] Fixed 1920×1080 `.slide` + `fit()` self-scaling; RTL Arabic.
- [ ] Announces `meta` on load (before any `hello`) and on `hello`.
- [ ] Handles `next`, `prev`, `goto`, `reset`; emits `state` after each change.
- [ ] Reveal elements use `data-k`; tables/diagrams visible as structure at step 0.
- [ ] All digits Arabic-Indic; SVG arrows computed from the column grid.
- [ ] No console errors; sensible standalone preview.
