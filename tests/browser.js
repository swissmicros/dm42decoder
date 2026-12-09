// node tests/browser.js — drives DM42EncoderDecoder.html in Chromium: the DM42n calculator in DM42 mode
// (dm42-embed/), Plus42 in Plus42 mode and as the fallback. Needs Playwright, which the project does not
// depend on: `npm i --no-save playwright && npx playwright install chromium` (or NODE_PATH pointing at one).
// Not part of tests/run.js. SHOT=1 also saves screenshots of the calculator panel to tests/.cache/.
// Copyright (C) 2026 SwissMicros GmbH
// SPDX-License-Identifier: GPL-2.0-only
const http = require('http'), fs = require('fs'), path = require('path');
let chromium;
try { ({ chromium } = require('playwright')); } catch {
  console.error('Playwright is not installed: npm i --no-save playwright && npx playwright install chromium'); process.exit(2);
}
const ROOT = path.join(__dirname, '..');
const { version: VERSION } = require('../package.json');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.wasm': 'application/wasm',
  '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.png': 'image/png', '.jpg': 'image/jpeg', '.css': 'text/css' };
const server = http.createServer((req, res) => {
  const p = path.normalize(decodeURIComponent(new URL(req.url, 'http://x').pathname)).replace(/^(\.\.[/\\])+/, '');
  const file = path.join(ROOT, p === '/' ? 'DM42EncoderDecoder.html' : p);
  if (!file.startsWith(ROOT) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) { res.writeHead(404); res.end('not found'); return; }
  res.writeHead(200, { 'Content-Type': TYPES[path.extname(file)] || 'application/octet-stream' });
  fs.createReadStream(file).pipe(res);
});

let fails = 0;
const check = (ok, msg) => { console.log((ok ? 'ok   ' : 'FAIL ') + msg); if (!ok) fails++; };
const LISTING = 'LBL "SQ"\nX↑2\nRTN\nEND';
const T = 60000;

async function open(browser, base, routes = {}) {
  const ctx = await browser.newContext({ serviceWorkers: 'block' });
  for (const [pattern, status] of Object.entries(routes)) await ctx.route(pattern, r => r.fulfill({ status, body: 'not found' }));
  const page = await ctx.newPage();
  page.on('pageerror', e => console.log('  page error:', e.message));
  await page.goto(base + '/DM42EncoderDecoder.html');
  await page.fill('#src', LISTING);
  return { ctx, page };
}
const visible = (page, sel) => page.locator(sel).isVisible();
const status = page => page.locator('#calcStatus').innerText();
const waitStatus = (page, re) => page.waitForFunction(s => new RegExp(s).test(document.getElementById('calcStatus').innerText), re.source, { timeout: T });
const waitDM42n = page => page.waitForFunction(() => window.DM42n, null, { timeout: T });
const programs = page => page.evaluate(() => window.DM42n.programs());
const hasSQ = list => list.some(p => p.includes('SQ'));
async function showCalc(page) { await page.click('#calcToggle'); }
async function step(name, fn) { if (process.env.ONLY && !process.env.ONLY.split(',').includes(name)) return; try { await fn(); } catch (e) { check(false, `${name}: ${e.message.split('\n')[0]}`); } }

(async () => {
  await new Promise(r => server.listen(0, '127.0.0.1', r));
  const base = `http://127.0.0.1:${server.address().port}`;
  // PW_CHANNEL=chrome uses the installed Chrome where Playwright's own browser cannot be downloaded
  const browser = await chromium.launch(process.env.PW_CHANNEL ? { channel: process.env.PW_CHANNEL } : {});
  try {
    await step('site', async () => {
      // the shared header, footer and theme (swissmicros-web-base)
      const errors = [];
      const ctx = await browser.newContext({ serviceWorkers: 'block', colorScheme: 'light' });
      const page = await ctx.newPage();
      page.on('pageerror', e => { errors.push(e.message); console.log('  page error:', e.message); });
      await page.goto(base + '/DM42EncoderDecoder.html');
      const bar = await page.evaluate(() => [...document.querySelectorAll('header.topbar')].map(h => ({
        logo: !!h.querySelector('.site-logo'), text: h.textContent, first: h === document.body.firstElementChild })));
      check(bar.length === 1 && bar[0].logo && bar[0].text.includes('DM42 Encoder/Decoder') && bar[0].first,
        'site: one header.topbar, first in <body>, with the SwissMicros logo and "DM42 Encoder/Decoder"');
      const foot = await page.evaluate(() => {
        const f = document.querySelector('footer.site-footer'); if (!f) return null;
        const p = f.querySelectorAll('p');
        const last = [...document.body.children].filter(e => e.tagName !== 'SCRIPT').pop();
        return { line1: p[0] && p[0].textContent, links: p[1] ? [...p[1].querySelectorAll('a')].map(a => a.href) : [], last: last === f };
      });
      const line1 = `© ${new Date().getFullYear()} Rudi Bjørn Rasmussen, SwissMicros · DM42 Encoder/Decoder · ${VERSION}`;
      check(!!foot && foot.line1 === line1 && foot.last, `site: footer.site-footer is last and reads "${line1}" (got ${JSON.stringify(foot && foot.line1)})`);
      check(!!foot && foot.links.join(' ') === 'https://www.swissmicros.com/ https://github.com/swissmicros/dm42decoder',
        'site: the footer links swissmicros.com and the source on GitHub');
      check(await page.evaluate(() => !document.querySelector('.lang-picker') && !document.getElementById('themeBtn')),
        'site: no language picker (English only) and no old #themeBtn');
      check(await page.evaluate(() => !!document.querySelector('.bar-controls #aboutBtn')), 'site: #aboutBtn is in the bar\'s controls');
      check(await page.evaluate(() => !document.documentElement.hasAttribute('data-theme')),
        'site: with no stored theme, <html> has no data-theme (the OS decides)');
      await page.click('.theme-switch button[data-theme="dark"]');
      check(await page.evaluate(() => document.documentElement.dataset.theme === 'dark' && localStorage.getItem('dm42theme') === 'dark'),
        'site: the switch\'s dark button sets data-theme="dark" and stores dm42theme=dark');
      await page.click('#aboutBtn');
      const opened = await page.evaluate(() => document.getElementById('about').open);
      await page.click('#aboutClose');
      check(opened && !(await page.evaluate(() => document.getElementById('about').open)), 'site: About opens and closes');
      check(!errors.length, 'site: no page errors');
      await ctx.close();
    });

    await step('theme-boot', async () => {
      // a stored theme is on <html> before the body is parsed (the boot script in <head>), against the OS's
      for (const [stored, os] of [['light', 'dark'], ['dark', 'light']]) {
        const ctx = await browser.newContext({ serviceWorkers: 'block', colorScheme: os });
        await ctx.addInitScript(k => {
          try { localStorage.setItem('dm42theme', k); } catch {}
          new MutationObserver((ms, obs) => {
            if (document.body) { window.__themeAtBody = document.documentElement.getAttribute('data-theme'); obs.disconnect(); }
          }).observe(document, { childList: true, subtree: true });
        }, stored);
        const page = await ctx.newPage();
        await page.goto(base + '/DM42EncoderDecoder.html');
        const at = await page.evaluate(() => window.__themeAtBody);
        check(at === stored, `theme-boot: dm42theme=${stored} with the OS ${os} gives data-theme="${stored}" before the body (got ${at})`);
        await ctx.close();
      }
    });

    await step('layout-shift', async () => {
      // the bar is in place before the page under it is painted, and nothing else moves on load (CLS under 0.01;
      // what is left is the embedded fonts replacing the fallback, about 0.001)
      for (const viewport of [{ width: 1280, height: 800 }, { width: 390, height: 844 }]) {
        for (let i = 0; i < 2; i++) {
          const ctx = await browser.newContext({ serviceWorkers: 'block', colorScheme: 'light', viewport });
          const page = await ctx.newPage();
          await page.goto(base + '/DM42EncoderDecoder.html', { waitUntil: 'load' });
          await page.waitForTimeout(500);
          const cls = await page.evaluate(() => new Promise(res => {
            let sum = 0;
            new PerformanceObserver(l => { for (const e of l.getEntries()) if (!e.hadRecentInput) sum += e.value; })
              .observe({ type: 'layout-shift', buffered: true });
            setTimeout(() => res(sum), 200);
          }));
          check(cls < 0.01, `layout-shift: ${viewport.width}×${viewport.height}, load ${i + 1}: CLS ${cls.toFixed(4)} < 0.01`);
          await ctx.close();
        }
      }
    });

    await step('colours', async () => {
      // the page's colours are the base's tokens, with a stored theme and with the OS's; the bar is the base's size
      const PAGE = { light: 'rgb(233, 230, 223)', dark: 'rgb(20, 21, 23)' }, ACCENT = { light: 'rgb(47, 109, 181)', dark: 'rgb(106, 165, 236)' };
      for (const [theme, os, stored] of [['light', 'dark', 'light'], ['dark', 'light', 'dark'], ['light', 'light', null], ['dark', 'dark', null]]) {
        const errors = [];
        const ctx = await browser.newContext({ serviceWorkers: 'block', colorScheme: os, viewport: { width: 1280, height: 800 } });
        if (stored) await ctx.addInitScript(k => { try { localStorage.setItem('dm42theme', k); } catch {} }, stored);
        const page = await ctx.newPage();
        page.on('pageerror', e => { errors.push(e.message); console.log('  page error:', e.message); });
        await page.goto(base + '/DM42EncoderDecoder.html');
        const how = stored ? `dm42theme=${stored}, OS ${os}` : `nothing stored, OS ${os}`;
        const got = await page.evaluate(() => {
          const box = e => { const r = e.getBoundingClientRect(); return [Math.round(r.width * 10) / 10, Math.round(r.height * 10) / 10]; };
          return {
            body: getComputedStyle(document.body).backgroundColor,
            pri: getComputedStyle(document.querySelector('button.pri')).backgroundColor,
            bar: box(document.querySelector('header.topbar'))[1],
            switches: [...document.querySelectorAll('.theme-switch button')].map(box),
            about: box(document.getElementById('aboutBtn'))[1],
          };
        });
        check(got.body === PAGE[theme], `colours (${how}): the body's background is the base's ${theme} --page ${PAGE[theme]} (got ${got.body})`);
        check(got.pri === ACCENT[theme], `colours (${how}): button.pri is the base's ${theme} --accent ${ACCENT[theme]} (got ${got.pri})`);
        check(!errors.length, `colours (${how}): no page errors`);
        if (stored !== 'light') { await ctx.close(); continue; } // the sizes and About once
        check(got.bar >= 44 && got.bar <= 52, `colours: header.topbar is 44 to 52 px high at 1280 × 800 (got ${got.bar})`);
        check(got.switches.length >= 2 && got.switches.every(([w, h]) => w === 28 && h === 24),
          `colours: each .theme-switch button is 28 × 24 (got ${JSON.stringify(got.switches)})`);
        check(got.about >= 28 && got.about <= 32, `colours: the About button is the bar's height, about 30 px (got ${got.about})`);
        await page.click('header.topbar #aboutBtn');
        const opened = await page.evaluate(() => document.getElementById('about').open);
        await page.click('#aboutClose');
        check(opened && !(await page.evaluate(() => document.getElementById('about').open)), 'colours: the bar\'s About button opens #about and its Close closes it');
        await ctx.close();
      }
    });

    await step('DM42n', async () => {
      const { ctx, page } = await open(browser, base);
      await showCalc(page); await waitDM42n(page);
      check(await visible(page, '#dm42n') && !(await visible(page, '#calcBody')) && !(await visible(page, '#calcShot')),
        'dm42n shown: DM42 mode shows the DM42n, not Plus42, and hides Copy display image');

      await page.click('#calcLoad'); await waitStatus(page, /Loaded "SQ"/);
      const r = await page.evaluate(async () => { await window.DM42n.run('7\nXEQ "SQ"'); return (await window.DM42n.stack())[0].text; });
      check(hasSQ(await programs(page)) && r.startsWith('49'), `load: SQ imported into the DM42n and 7 XEQ "SQ" gives ${r}`);

      await page.evaluate(() => document.getElementById('dm42n').shadowRoot.querySelector('[tabindex="0"]').focus());
      await page.keyboard.type('12');
      await page.click('#calcLoad'); await waitStatus(page, /EXIT/);
      check(/busy/i.test(await status(page)), 'busy: Load while a number is typed says to press EXIT');
      await page.evaluate(() => document.getElementById('dm42n').shadowRoot.querySelector('[tabindex="0"]').focus());
      await page.keyboard.press('Escape');

      await page.check('#p42');
      await page.waitForFunction(() => !document.getElementById('calcBody').hidden && document.getElementById('dm42nWrap').hidden, null, { timeout: T });
      if (process.env.SHOT) await page.locator('#calcSec').screenshot({ path: path.join(__dirname, '.cache', 'plus42-mode.png') });
      await page.uncheck('#p42');
      await page.waitForFunction(() => document.getElementById('calcBody').hidden && !document.getElementById('dm42nWrap').hidden, null, { timeout: T });
      check(hasSQ(await programs(page)), 'toggle: Plus42 mode on shows Plus42; off again shows the same DM42n with SQ');
      if (process.env.SHOT) {
        for (const [w, n] of [[1280, 'desktop'], [390, 'phone']]) {
          await page.setViewportSize({ width: w, height: 900 });
          await page.locator('#calcSec').screenshot({ path: path.join(__dirname, '.cache', `dm42n-${n}.png`) });
        }
      }

      await page.waitForTimeout(1500); // the embed saves its state about half a second after a change
      await page.reload(); await showCalc(page); await waitDM42n(page);
      await page.evaluate(() => window.DM42n.ready);
      check(hasSQ(await programs(page)), 'persist: after a reload the DM42n still has SQ');
      await ctx.close();
    });

    await step('fallback', async () => {
      const { ctx, page } = await open(browser, base, { '**/dm42-embed/**': 404 });
      await showCalc(page);
      await page.click('#calcLoad'); await waitStatus(page, /Loaded "SQ"/);
      check(await visible(page, '#calcBody') && !(await visible(page, '#dm42n')), 'fallback: without dm42-embed/ the page uses Plus42');
      await ctx.close();
    });

    await step('wasm-404', async () => {
      const { ctx, page } = await open(browser, base, { '**/dm42-embed/dm42.wasm': 404 });
      await showCalc(page); await waitStatus(page, /could not load/);
      await page.waitForFunction(() => !document.getElementById('calcBody').hidden, null, { timeout: T });
      check(await visible(page, '#calcBody'), 'wasm-404: a failed DM42n download is reported and Plus42 takes over');
      await ctx.close();
    });
    await step('detach', async () => {
      const { ctx, page } = await open(browser, base);
      await showCalc(page); await waitDM42n(page);
      await page.click('#calcLoad'); await waitStatus(page, /Loaded "SQ"/);
      const [win] = await Promise.all([page.waitForEvent('popup'), page.click('#calcDetach')]);
      win.on('pageerror', e => console.log('  popup error:', e.message));
      await win.waitForFunction(() => window.DM42n, null, { timeout: T });
      check(/mode=dm42/.test(win.url()) && hasSQ(await programs(win)) && await visible(win, '#dm42nWrap') && !(await visible(win, '#calcBody')),
        'detach: Web42 opens in DM42 mode with the DM42n and the program the page had');
      await page.waitForFunction(() => document.getElementById('dm42nWrap').classList.contains('paused') && !window.DM42n, null, { timeout: T });
      check(await visible(page, '#calcPaused'), 'detach: the page shows "in its own window" and has stopped its DM42n');

      await page.fill('#src', 'LBL "CU"\nENTER\nENTER\n×\n×\nRTN\nEND');
      await page.click('#calcLoad'); await waitStatus(page, /own window/);
      await win.waitForFunction(async () => (await window.DM42n.programs()).some(p => p.includes('CU')), null, { timeout: T });
      check(true, 'detach: Load on the page reaches the DM42n in the other window');

      await win.close({ runBeforeUnload: true });
      await waitDM42n(page);
      check((await programs(page)).some(p => p.includes('CU')), 'detach: closing the window gives the page back its DM42n, with CU');
      await ctx.close();
    });

    await step('web42', async () => {
      const ctx = await browser.newContext();
      const page = await ctx.newPage();
      page.on('pageerror', e => console.log('  page error:', e.message));
      await page.goto(base + '/calc.html');
      await waitDM42n(page);
      check(await visible(page, '#dm42nWrap') && await visible(page, '#dmMenu') && !(await visible(page, '#calcBody')), 'web42: DM42 mode runs the DM42n, with a MENU button');
      await page.click('#dmMenu');
      check(await page.evaluate(() => document.getElementById('menu').open) && !(await visible(page, '[data-plus42-only]')) && await visible(page, '#p42') && !(await visible(page, '#calcPaste')),
        'web42: MENU opens the menu, without the skins and Paste that only Plus42 has');
      await page.click('#menuClose');
      await page.evaluate(() => navigator.serviceWorker.ready);
      await page.waitForFunction(async () => (await caches.keys()).some(k => /-[0-9a-f]{7,}$/.test(k)) &&
        !!(await caches.match('dm42-embed/dm42.wasm')), null, { timeout: T });
      await ctx.setOffline(true);
      await page.reload(); await waitDM42n(page);
      check(true, 'web42 offline: the DM42n starts from the service worker\'s cache');
      if (process.env.SHOT) await page.screenshot({ path: path.join(__dirname, '.cache', 'web42-dm42n.png') });
      await ctx.close();
    });
    await step('auto-plus42', async () => {
      const { ctx, page } = await open(browser, base);
      await showCalc(page); await waitDM42n(page);
      const bytes = await page.evaluate(() => Array.from(DM42.encode('LBL "EQ"\n\'A*B\'\nEND', { plus42: true }).bytes));
      await page.setInputFiles('#file', { name: 'eq.raw', mimeType: 'application/octet-stream', buffer: Buffer.from(bytes) });
      await page.waitForFunction(() => document.getElementById('p42').checked, null, { timeout: T });
      await page.click('#calcLoad'); await waitStatus(page, /Loaded "EQ"/);
      check(await visible(page, '#calcBody') && !(await visible(page, '#dm42nWrap')) && /Plus42/.test(await page.locator('#calcToggle').innerText()),
        'auto-plus42: a decoded Plus42 file switches the panel to Plus42, and Load goes to the Plus42 on screen');
      await ctx.close();
    });

    await step('claim-during-mount', async () => {
      const ctx = await browser.newContext({ serviceWorkers: 'block' });
      await ctx.route('**/dm42-embed/dm42.wasm', async r => { await new Promise(res => setTimeout(res, 3000)); await r.continue(); });
      const page = await ctx.newPage(); await page.goto(base + '/DM42EncoderDecoder.html'); await page.fill('#src', LISTING);
      await showCalc(page);
      const [win] = await Promise.all([page.waitForEvent('popup'), page.click('#calcDetach')]);
      await page.click('#calcLoad'); await waitStatus(page, /own window/);
      await win.waitForFunction(async () => window.DM42n && (await window.DM42n.programs()).some(p => p.includes('SQ')), null, { timeout: T });
      await page.waitForTimeout(4000);
      check(!(await page.evaluate(() => !!window.DM42n)) && await page.evaluate(() => document.getElementById('dm42nWrap').classList.contains('paused')),
        'claim-during-mount: Web42 opened while the page is still starting its DM42n ends with one DM42n (in Web42), and Load reaches it');
      await ctx.close();
    });

    await step('load-after-close', async () => {
      const { ctx, page } = await open(browser, base);
      await showCalc(page); await waitDM42n(page);
      const tab = await ctx.newPage(); await tab.goto(base + '/calc.html?mode=dm42');
      await tab.waitForFunction(() => window.DM42n, null, { timeout: T });
      await page.waitForFunction(() => !window.DM42n, null, { timeout: T });
      await tab.close({ runBeforeUnload: true });
      await page.waitForFunction(() => /window was closed/.test(document.getElementById('calcPaused').innerText), null, { timeout: T });
      await page.click('#calcLoad'); await waitStatus(page, /Loaded "SQ"/);
      check(hasSQ(await programs(page)), 'load-after-close: Load after the other window closed takes the DM42n back and imports the program');
      await ctx.close();
    });

    await step('web42-plus42-file', async () => {
      const ctx = await browser.newContext({ serviceWorkers: 'block' });
      const page = await ctx.newPage(); await page.goto(base + '/calc.html'); await waitDM42n(page);
      await page.setInputFiles('#fileTxt', { name: 'eq.txt', mimeType: 'text/plain', buffer: Buffer.from('LBL "EQ"\n12_km\nEND\n') });
      await waitStatus(page, /Loaded "EQ"/);
      check(await page.evaluate(() => document.getElementById('p42').checked) && await visible(page, '#calcBody') && !(await visible(page, '#dm42nWrap')),
        'web42-plus42-file: a Plus42 listing in Web42\'s DM42 mode switches it to Plus42 instead of loading it into the DM42n');
      await ctx.close();
    });

    await step('broken-state', async () => {
      const ctx = await browser.newContext({ serviceWorkers: 'block' });
      let first = true; // the calculator fails to start once, as with a saved state that stops it
      await ctx.route('**/dm42-embed/dm42.mjs', r => { if (!first) return r.continue(); first = false; return r.fulfill({ contentType: 'text/javascript', body: 'throw new Error("boom")' }); });
      const page = await ctx.newPage(); await page.goto(base + '/DM42EncoderDecoder.html'); await page.fill('#src', LISTING);
      await showCalc(page); await waitStatus(page, /Reset/);
      check(await visible(page, '#dm42nWrap') && !(await visible(page, '#calcBody')), 'broken-state: a DM42n that stops at start stays shown, and the status points to Reset');
      await page.click('#calcReset'); await page.click('#calcReset'); await waitStatus(page, /reset/i);
      await waitDM42n(page);
      await page.click('#calcLoad'); await waitStatus(page, /Loaded "SQ"/);
      check(hasSQ(await programs(page)), 'broken-state: Reset clears it and starts a working DM42n');
      await ctx.close();
    });
  } finally { await browser.close(); server.close(); }
  console.log(fails ? `\n${fails} check(s) failed` : '\nAll browser checks passed');
  process.exit(fails ? 1 : 0);
})();
