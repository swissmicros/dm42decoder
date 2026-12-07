<!-- This file's text: SPDX-License-Identifier: GPL-2.0-or-later, Copyright © 2026 SwissMicros GmbH.
     The drawing and BDF files it describes are not under that licence; see below. -->
# DM42n drawing (the calculator's face)

- **Files:** `../../assets/dm42n/drw_dm42n_front_600.png` (the official DM42n front drawing, 1983 x 3566, 600 dpi,
  transparent round the body), `dm42n.png` (the face the page shows, 1025 x 1916) and `icon.png` (the page's icon,
  the whole drawing at 64 pixels tall).
- **Author / owner:** SwissMicros.
- **`dm42n.png` (the face):** **© SwissMicros GmbH. Anyone may use, copy and redistribute `dm42n.png`, also outside SwissMicros's own pages, for example with the DM42n embed (`dist/embed/`); it is not covered by the repository's GPL-2.0 licence.**
- **The drawing and `icon.png`:** **© SwissMicros GmbH. All rights reserved. Included in this repository and on the site with
  SwissMicros's permission; not covered by the repository's GPL-2.0 licence.**
- **Source:** the SwissMicros `visual_assets_collection`,
  `drawings/calculator/bitmap/drw_dm42n_front_600.png` (sha256
  `ce58c79ea9e9ee7487790c6cc1824407a1c4022c38d74b54d63107b2e36cc117`), imported 2026-11-26. It replaces the
  DM42 product photo the first version of the page used (its legends were a DM42's, not a DM42n's).

`dm42n.png` is made from the drawing by `tools/face-image.ts` (`npx tsx tools/face-image.ts`; `--check` confirms the
committed file is its output, and `test/web/face.test.ts` checks the same). It scales the drawing by 2 / 3.55262 (the
drawing's LCD dot pitch) with an exact area average, so each of the LCD's 400 x 240 dots is 2 x 2 face pixels and
the LCD lands on whole pixels (x 112, y 135, 800 x 480), and paints the drawing's mock-up screen over with its own
LCD ground colour (#d6d1ca; its top 22 dot rows black, as DM42PGM draws its header bar there): the page draws the live LCD there (`web/src/calc-pane.ts`). Everything else (the case,
the bezel with its "SwissMicros" and "DM42n" marks, the keys and all key legends) is the drawing's, unchanged. The
key hit zones in `web/src/face.ts` were measured on the drawing (each cap's black outline) and mapped through the
same scaling.

# DMCP5 fonts (the LCD)

The LCD's text is drawn with the DMCP5 3.58 fonts, extracted from the DMCP5 3.58 image into
`shim/fonts/fonts.c` by `tools/fonts-import.ts`; they are compiled into `dm42.wasm`. Their BDF sources are in
`../../assets/fonts/` (test references, not compiled in).

- **Font data in the simulator** (`shim/fonts/fonts.c`, compiled into `dm42.wasm`): © SwissMicros GmbH, published by
  SwissMicros under GPL-2.0-or-later (`COPYING` holds version 2).
- **BDF files** (`assets/fonts/`): © SwissMicros GmbH. All rights reserved. Included in this repository and on the site with SwissMicros's permission; not covered by the repository's GPL-2.0 licence.
