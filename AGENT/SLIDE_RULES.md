# AGENT/SLIDE_RULES.md — Slide Content Rules (owner feedback log)

> Hard rules for AUTHORING slide collections. Distilled from every owner
> review round (2026-12-26, sessions 3–6) so no issue ever repeats.
> Complements `RULES.md` (platform rules) and `protocols/slide-protocol.md`
> (technical protocol). Append new owner rules at the bottom log.

## SR1 — Content & fidelity

1. **One problem per slide** — problems from the book are never merged;
   every problem keeps its own slide, its own text, numbers, and solution
   space, in the **original book order**.
2. **Every exercise is fully solved** in its slide (progressive reveal) —
   this reversed the earlier "hide answers" rule (owner decision, جلسة ٤).
3. **Arithmetic double-check is mandatory** before writing any solution:
   every carry/borrow digit, every partial product/quotient, every result
   must be re-verified by code (`scripts/verify_math.py` or equivalent) —
   e.g. `30.55 − 2.86`: borrow is ٥ → ٤ (tenths), carry cell ١٤, result
   tenths ٦ (٢٧٫٦٩). A wrong intermediate digit is a defect (جلسة ٦).
4. **Never pad zeros unless they are mathematically required** (جلسة ٦):
   - الجمع/الطرح: write a trailing zero ONLY when the two operands have a
     different number of decimal places (e.g. `32.45 + 7.9 → 7.90` is
     required; `16.5 + 89.3`, `24.6 − 13.3`, `9.1 − 6.6`, `17.4 − 11.2`,
     `2.6 + 10.8`, `9.5 + 12.9` need NO padding).
   - Never write a LEADING zero (`06.39`, `08.52`) to "unify columns" —
     leave the column empty instead.
   - الضرب: never pad or align — ignore the commas, multiply, then count
     decimal places.
   - القسمة: only the comma MOVEMENT (÷ decimals) and the brought-down
     zeros inside the long division are allowed.
5. **All digits Arabic-Indic (٠–٩, ٫)** in slide content; Western digits
   never appear in text/tables/diagrams (data-k attributes and JS stay
   Western).

## SR2 — Reveal order (data-k discipline)

1. **Structure first, contents per step**: tables/diagrams/vertical calcs
   appear as empty structure at step 0, then fill in.
2. **Every revealed element appears on the SAME step that explains it**:
   - a carry/borrow digit and its arrow appear with the step text that
     performs that carry/borrow — never earlier;
   - each result digit appears with the step that computes it;
   - the decimal point of a result appears with (or after) its first digit.
3. **Long division follows the operational order**: divisor/dividend at the
   transform step → first quotient digit + its product + remainder with the
   step that computes them → each brought-down digit, each next quotient
   digit, product and remainder with their own step. Shifting text without
   shifting the drawing (or vice-versa) is a defect (جلسة ٦).
4. Step texts are numbered ١، ٢، ٣… and their `data-k` sequence is strictly
   the play order; `k0` offsets (e.g. division slides starting at k2) must
   be accounted for when assigning drawing cells.

## SR3 — Geometry & typography

1. **SVG arrowheads**: `markerUnits="userSpaceOnUse"`, ~14px triangle
   (`markerWidth/Height="14" refX="11.5" refY="7"`, path `M0,0 L14,7 L0,14`)
   — never strokeWidth-scaled (rendered 3–4× too large).
2. **Numbers in solution layouts are classroom-readable**: `.vc`/`.ld` must
   set `font-size: var(--vc-fs)/var(--ld-fs)` explicitly (never inherit the
   19.2px slide base). Vertical calcs ~62–83px, long division ~46–63px,
   pv-table digits 47px, area-model digits 49px.
3. When scaling a vc/ld construct, scale its overlay arrow SVGs (width /
   height attrs) by the SAME cumulative ratio.
4. All arrow start/end points are computed from the fixed-width character
   column grid — never hand-guessed.
5. `.qbox` is `display:flex` with `flex-shrink:0` (grid stacks its text
   nodes and clips the question).

## SR4 — Layout discipline

1. Slides fit the 1920×1080 canvas at 100% zoom at EVERY step (final step
   is the densest) — verified by `scripts/qa_overflow.py` (0 overflow, 0
   console errors) plus a rendered screenshot check.
2. No template scaffolding wrappers — pure design-system
   `deck/slide/slide__content` + `ds-*` components.
3. Generated slides always come from versioned scripts in `scripts/`
   (`slides_common.py`, `slides_a.py`, `slides_b.py`, `build_slides.py`,
   post-passes `fix_slides_v*.py`) — never hand-edited one-offs — so a
   collection can be regenerated and audited.

---

## سجل القواعد (append-only)

- **2026-12-26 (جلسة ٣)** — one problem per slide; manual-only control bars;
  slides via versioned generator scripts.
- **2026-12-26 (جلسة ٤)** — six-fix redesign: native 1920×1080 design-system
  fit; RTL table direction fixed + skeleton-first tables; reveal synced to
  written steps; Arabic-Indic digits; SVG endpoints recomputed; exercises
  fully solved.
- **2026-12-26 (جلسة ٥)** — smaller arrowheads (userSpaceOnUse 14px);
  bigger solution-layout numbers (explicit --vc-fs/--ld-fs + pass-4 scale).
- **2026-12-26 (جلسة ٦)** — no unnecessary padded/leading zeros; slide 13
  borrow chain corrected (٥→٤، ١٤، ٢٧٫٦٩); reveal order of step texts and
  long-division items synchronized (division items shifted to their own
  steps; vc carry/result cells moved to their computing steps).
