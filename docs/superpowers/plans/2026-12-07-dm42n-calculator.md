# DM42n calculator in DM42 mode — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** In DM42 mode the encoder/decoder page's calculator panel is the real DM42n (`mountDM42`), with Plus42 kept for Plus42 mode and as the fallback when the embed folder is missing.

**Architecture:** The DM42n embed folder is committed at `dm42-embed/` (copied from the simulator's `dist/embed/` by a script) and published by the Pages workflow. `src/calc.js` (classic script, inlined into `DM42EncoderDecoder.html` by `build.js`) loads it with dynamic `import()` on first need, mounts it into `#dm42n`, and routes Load / Reset / Copy X to it while Plus42 mode is off. A Playwright browser check drives the built page.

**Tech Stack:** plain JS (no npm deps in the project), Node 22 `build.js`, DM42n embed (ES module + Worker + wasm), Playwright (optional, for the browser check only).

**Spec:** `docs/superpowers/specs/2026-12-07-dm42n-calculator-design.md`

## Global Constraints

- Work on local branch `rudi-import` only. No push, no PR, no deploy.
- Keep Rudi's copyright and `SPDX-License-Identifier: GPL-2.0-only` headers; new files of ours carry `SPDX-License-Identifier: GPL-2.0-only` and `Copyright (C) 2026 SwissMicros GmbH`.
- Ship the embed's `COPYING.txt`, `LICENSES/`, `README.txt`, `assets/ATTRIBUTION.md` unchanged.
- Only on the encoder/decoder page (`document.body.dataset.calcWhere === 'page'`); `calc.html` (Web42) behaviour unchanged.
- Embed URL: `dm42-embed/dm42-embed.js`, resolved against the page (`new URL('dm42-embed/dm42-embed.js', location.href)`).
- `node build.js --check` and `node tests/run.js` stay green; generated files are rebuilt with `node build.js` and committed.

## Review Focus

1. Load pressed while the DM42n runs a program / has a menu open → `calculator busy` → status says to press EXIT, nothing else breaks. (Task 3 test `busy`.)
2. `dm42-embed/` missing (Rudi's own site) → Show and Load silently use Plus42, exactly as before. (Task 3 test `fallback`.)
3. Module loads but `dm42.wasm` 404s → error shown in status, page falls back to Plus42 for the session. (Task 3 test `wasm-404`.)
4. Plus42 mode toggled while the DM42n is shown, then back → the DM42n keeps its programs (not re-mounted). (Task 3 test `toggle`.)
5. Reload → programs loaded earlier are still in the DM42n (`persist: true`). (Task 3 test `persist`.)

---

### Task 1: The embed folder in the repository and on the site

**Files:**
- Create: `tools/update-dm42-embed.sh`
- Create: `dm42-embed/` (output of the script)
- Modify: `.github/workflows/pages.yml` (the "Site" step)

**Interfaces:**
- Produces: `dm42-embed/dm42-embed.js` exporting `mountDM42`; site layout `_site/dm42-embed/…`.

- [ ] **Step 1:** Write `tools/update-dm42-embed.sh <dm42-repo>`: fail unless `<dm42-repo>/dist/embed/dm42-embed.js` exists; replace `dm42-embed/` with a copy of `dist/embed/` minus `demo.html`; print the commit line from its `README.txt`.
- [ ] **Step 2:** Run `tools/update-dm42-embed.sh /home/michael/Github/dm42`. Expected: `dm42-embed/` holds dm42-embed.js, .d.ts, worker.js, dm42.mjs, dm42.wasm, assets/, COPYING.txt, LICENSES/, README.txt; prints `4a00986`.
- [ ] **Step 3:** In `pages.yml`'s Site step add `cp -r dm42-embed _site/dm42-embed`. Verify by running the Site step's commands locally into a scratch dir and listing `_site/dm42-embed/dm42.wasm`.
- [ ] **Step 4:** Commit `Add the DM42n embed (dm42-embed/, from the DM42n simulator 4a00986)`.

### Task 2: Browser check (failing first)

**Files:**
- Create: `tests/browser.js` (run: `node tests/browser.js`; needs `npm i --no-save playwright`; not part of `tests/run.js`)

**Interfaces:**
- Consumes: built `DM42EncoderDecoder.html`, `dm42-embed/`.
- Produces: page hooks it asserts on: `#dm42n` element; `#calcStatus` text; `window.DM42n` = the mounted handle (test hook, set once mounted).

Serve the repo root with a minimal `node:http` static server (correct MIME for `.js`/`.mjs` = `text/javascript`, `.wasm` = `application/wasm`) on a random port; fresh browser context per test. Encode via the page: fill `#src` with `LBL "SQ"\nX↑2\nRTN\nEND`, uncheck `#p42`.

- [ ] **Step 1:** Tests, each `check(ok, name)` like `tests/run.js`:
  - `dm42n shown`: click `#calcToggle` → `#dm42n` visible, `#calcBody` hidden, `#calcShot` hidden.
  - `load`: click `#calcLoad` → `#calcStatus` contains `Loaded "SQ"`; `await DM42n.programs()` contains `["SQ"]`; `DM42n.run('7\nXEQ "SQ"')` then `stack()[0].text` starts with `49`.
  - `busy`: put the calculator mid-entry (click the face to focus it, `page.keyboard.type('12')`), then `#calcLoad` → status contains `EXIT`.
  - `toggle`: check `#p42` → `#calcBody` visible, `#dm42n` hidden; uncheck → `#dm42n` visible and `programs()` still contains `["SQ"]`.
  - `persist`: reload, show, `programs()` contains `["SQ"]`.
  - `fallback`: route `**/dm42-embed/**` → 404; show → `#calcBody` visible, `#dm42n` hidden; Load → status contains `Loaded "SQ"` (Plus42 path).
  - `wasm-404`: route `**/dm42.wasm` → 404; show → status contains `could not load`; `#calcBody` visible.
- [ ] **Step 2:** Run `node tests/browser.js`. Expected: FAIL at `dm42n shown`.
- [ ] **Step 3:** Commit with the test.

### Task 3: DM42n in place of Plus42 in DM42 mode

**Files:**
- Modify: `src/index.html` (calc section: `<div id="dm42n" class="dm42n" hidden></div>` after `<!--{{CALCBODY}}-->`; `id="calcIntro"` on the intro `<p>`; `id="calcCredit"` on the credit `<p>`; wrap the display box in `id="calcDisplay"`)
- Modify: `src/style.css` (`.dm42n{flex:0 0 auto;width:380px;max-width:100%}`)
- Modify: `src/calc.js` (`start`, `loadProgram`, `calcReset`, `calcCopy`, `calcToggle`, `p42` change)
- Rebuild: `DM42EncoderDecoder.html`, `calc.html`, `sw.js` via `node build.js`

**Interfaces (in calc.js):**
- `dm42nWanted(): boolean` — `WHERE === 'page' && !plus42() && !dm42nFailed && $('dm42n')`.
- `dm42n(): Promise<Dm42Embed|null>` — once: `import(url)`, `mountDM42($('dm42n'), { onProgress })`, `await ready`; sets `window.DM42n`; on any failure sets `dm42nFailed = true`, says `The DM42n could not load (…); using Plus42.` and returns null (and also hides it via `showCalc()`).
- `showCalc(): void` — shows `#dm42n` xor `#calcBody`; hides `calcShot`, `calcPaste`, `calcNormal`, `calcDisplay`, `pcKeys` label, `calcDetach` while the DM42n is wanted; sets toggle text `Show DM42n Calculator` / `Show Plus42 Calculator` (and Hide…), intro and credit text (credit: `Calculator: the DM42n simulator (DM42PGM firmware with Free42) © SwissMicros GmbH, GNU GPL v2.`).
- Fallback detection: a failed `import()` (404) sets `dm42nFailed` without a status message; a failure after the module loaded shows the message.

- [ ] **Step 1:** Implement the above. `start()` while `dm42nWanted()` → `dm42n()` instead of Plus42 (Plus42 not started). `loadProgram`: if wanted → `importRaw(bytes)`; ok → `Loaded ${labels} (${n} bytes). Press XEQ and pick it from the menu.`; `calculator busy` → `The calculator is busy: press EXIT on it, then try again.`; else the error text. If `dm42n()` returned null, continue with the Plus42 path. Reset (after the existing two-click arm) → `await dm.reset()`. Copy X → `(await dm.stack())[0].text`. `p42` change → `showCalc()` and, if the section is open, start the now-wanted calculator.
- [ ] **Step 2:** `node build.js && node build.js --check && node tests/run.js`. Expected: all pass.
- [ ] **Step 3:** `node tests/browser.js`. Expected: all 7 checks `ok`.
- [ ] **Step 4:** Manual look: screenshot of the open panel in DM42 mode and Plus42 mode (desktop 1280 px and phone 390 px widths) from the browser check (`SHOT=1`), no overlap or overflow.
- [ ] **Step 5:** Commit `DM42 mode: run programs on the DM42n`.

### Task 4: Docs and credits

**Files:**
- Modify: `src/index.html` (help list item "Show Plus42 Calculator…", Thanks section: a SwissMicros line), `README.md` (where it runs, DM42n in DM42 mode, `dm42-embed/` and its source/licence pointer, `tools/update-dm42-embed.sh`), `NOTICE` (DM42n embed section: GPL-2.0, source tarball per `dm42-embed/README.txt`, face image terms), `CHANGELOG.md` (`## [Unreleased]` entry)
- Rebuild generated files.

- [ ] **Step 1:** Edit the texts; keep every existing credit of Rudi and Thomas Okken.
- [ ] **Step 2:** `node build.js && node build.js --check && node tests/run.js && node tests/browser.js`. Expected: all pass.
- [ ] **Step 3:** Commit `Docs: the DM42n in DM42 mode`.
