# The DM42n calculator in DM42 mode — design

Approved by Michael on 2026-12-07.

## Why

dm42decoder.swissmicros.com serves Rudi Bjørn Rasmussen's DM42 Encoder/Decoder (merged into this repository with
its history). In DM42 mode a program loaded into the calculator should run on the real DM42n firmware (DM42PGM +
Free42, the DM42n simulator's embed, `mountDM42`) instead of Rudi's Plus42, so visitors see what a DM42 does.
Plus42 mode stays on Plus42: equations and units only exist there.

## Goals / non-goals

- Goal: in DM42 mode the calculator panel shows the DM42n; "Load program into calculator" imports the encoded
  bytes into it; Reset and Copy X work on it.
- Goal: the page falls back to Plus42 when `dm42-embed/` is not next to it (Rudi's own copy keeps working).
- Non-goal: a DM42n Web42 (calc.html) or moving the DM42n to its own window: an open question for Rudi.
- Anti-goal: losing Rudi's credit, copyright or GPL-2.0 notices; breaking Plus42 mode or calc.html.

## Approaches

- **A (chosen):** the DM42n takes Plus42's place in the same panel while Plus42 mode is off. One calculator at a
  time, so it is always clear where a program goes.
- B: a separate DM42n panel beside Plus42. Rudi's panel untouched, but two calculators on the page.

## Design

- `src/index.html`: a `<div id="dm42n" hidden>` beside the Plus42 body in `#calcSec`.
- `src/calc.js`, only on the encoder/decoder page (`WHERE === 'page'`): `dm42nWanted()` = Plus42 mode off and the
  embed has not failed to load. The embed is loaded with `import('dm42-embed/dm42-embed.js')` on first need and
  mounted into `#dm42n` (`persist: true`, progress in the status line). If the import fails, the page uses Plus42
  from then on.
  - While the DM42n is wanted: `#dm42n` shown and Plus42 body hidden (and not started); the buttons the DM42n has no
    counterpart for (Copy display image, Normal display, skin, PC keyboard, Open Web42) are hidden; titles name
    the DM42n.
  - Load: `importRaw(bytes)`; `calculator busy` → "press EXIT on the calculator, then try again"; other errors
    shown as they come.
  - Reset (same two-click confirmation): `reset()`. Copy X: `stack()[0].text`.
  - Turning Plus42 mode on shows Plus42 again; the DM42n stays mounted (hidden) and keeps its state.
- `dm42-embed/`: the embed folder copied from the DM42n simulator's `dist/embed/` by
  `tools/update-dm42-embed.sh <path-to-dm42>`, committed (as `plus42.wasm` is), with its COPYING.txt, LICENSES/,
  README.txt and assets/ATTRIBUTION.md. The page's credit line names the DM42n simulator in DM42 mode.
- `.github/workflows/pages.yml`: also copies `dm42-embed/` into the site.

## Left to the builder

Wording of status messages; exact CSS for the DM42n element's width (it fills its width, height follows).
