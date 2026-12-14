#!/usr/bin/env node
// Drives the app shell in a real Chrome and checks behavior that the Node tests cannot reach:
// editing and autorun, reset and undo, Tab indentation, the stale-draft notice, the per-tab hang
// marker for same-origin demos, search, routing, layout, the splitter and the drawer.
//
//   pnpm check:shell
//
// Like verify.mjs it runs the installed Google Chrome (CHROME_PATH overrides it) and loads
// playwright-core from this app or from PLAYWRIGHT_CORE.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const pw = createRequire(import.meta.url)(process.env.PLAYWRIGHT_CORE ?? 'playwright-core');
const chrome = process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : { channel: 'chrome' };
/** @param {string} id @param {Plant} [plant] */
const url = (id, plant) =>
  `${pathToFileURL(join(root, 'index.html')).href}${plant ? `?plant=${encodeURIComponent(JSON.stringify(plant))}` : ''}#${id}`;

const browser = await pw.chromium.launch({ ...chrome, headless: true });
const results = [];
const pageErrors = [];

/**
 * Storage to set up before the app's first script runs: an optional tab id for sessionStorage and
 * localStorage entries (age turns into an `at` that many milliseconds ago).
 * @typedef {{ tab?: string, entries?: { key: string, value: object, age?: number }[] }} Plant
 */

// Each check gets a fresh context, so storage never leaks from one check to the next. A check that
// needs stored state plants it with the first page it opens; nothing else has written to that
// context yet, so no earlier document's writes can race with it.
async function check(name, fn) {
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  await context.addInitScript(() => {
    if (window !== window.top) return; // previews run it too, and sandboxed ones have no storage
    const plant = new URLSearchParams(location.search).get('plant');
    if (!plant || sessionStorage.getItem('__planted')) return; // once per tab, not on reloads
    sessionStorage.setItem('__planted', '1');
    const { tab, entries = [] } = JSON.parse(plant);
    if (tab) sessionStorage.setItem('cssw:tab', tab);
    for (const { key, value, age } of entries) {
      localStorage.setItem(key, JSON.stringify(age === undefined ? value : { ...value, at: Date.now() - age }));
    }
  });
  /** @param {string} id @param {Plant} [plant] */
  const open = async (id, plant) => {
    const page = await context.newPage();
    page.on('pageerror', (e) => pageErrors.push(`${name}: ${e.message}`));
    await page.goto(url(id, plant));
    await page.waitForSelector('#frameHost > *');
    return page;
  };
  try {
    await fn(open);
    results.push(`ok    ${name}`);
  } catch (e) {
    results.push(`FAIL  ${name}\n      ${String(e.message).split('\n').join('\n      ')}`);
  } finally {
    console.log(results.at(-1));
    await context.close();
  }
}

// Booleans, not element handles: a failing assert would try to print a whole handle and stall.
const has = async (page, sel) => (await page.$(sel)) !== null;
const value = (page, sel) => page.$eval(sel, (t) => t.value);
const stored = (page, key) => page.evaluate((k) => JSON.parse(localStorage.getItem(k) ?? 'null'), key);
const ownMarker = (page) =>
  page.evaluate(() => JSON.parse(localStorage.getItem(`cssw:pending:${sessionStorage.getItem('cssw:tab')}`) ?? 'null'));
const caret = (page, sel, at) =>
  page.$eval(sel, (t, end) => {
    t.focus();
    const i = end ? t.value.length : 0;
    t.setSelectionRange(i, i);
  }, at === 'end');
const current = (page, id) => page.waitForSelector(`a[href="#${id}"][aria-current="page"]`);
const demoHtml = (page, id) => page.evaluate((i) => CSSW.features.find((f) => f.id === i).demo.html, id);
/** The toast's state, to compare and to print when a check fails. */
const toast = (page) =>
  page.evaluate(() => ({
    hidden: document.getElementById('toast').hidden,
    message: document.getElementById('toastMsg').textContent,
    action: document.getElementById('toastAction').textContent,
  }));

await check('editing reruns the preview and saves a draft; reset and undo restore code', async (open) => {
  const page = await open('focusgroup');
  const original = await value(page, '#ed-js');
  await caret(page, '#ed-js', 'end');
  await page.keyboard.type('\nconsole.log("check-shell");');
  await page.waitForFunction(() => [...document.querySelectorAll('#consoleList li')].some((li) => li.textContent.includes('check-shell')));
  assert.equal(await page.$eval('a[href="#focusgroup"] .side-edited', (e) => e.hidden), false, 'edited mark');
  const draft = await stored(page, 'cssw:draft:focusgroup');
  assert.ok(draft.js.includes('check-shell') && typeof draft.base === 'string', 'draft saved with its original');

  await page.click('#resetBtn');
  assert.equal(await value(page, '#ed-js'), original);
  assert.equal(await stored(page, 'cssw:draft:focusgroup'), null, 'reset drops the draft');
  assert.equal(await page.$eval('#toastAction', (b) => b.textContent), '실행 취소');
  await page.click('#toastAction');
  assert.ok((await value(page, '#ed-js')).includes('check-shell'), 'undo restores the edit');

  await caret(page, '#ed-css', 'start');
  const css = await value(page, '#ed-css');
  await page.keyboard.press('Tab');
  assert.equal(await value(page, '#ed-css'), `  ${css}`, 'Tab indents');
  await page.keyboard.press('ControlOrMeta+z');
  assert.equal(await value(page, '#ed-css'), css, 'native undo takes the indent back');
});

const oldDraft = { html: '<p>old draft</p>', css: '', js: '' };

await check('a draft of an older original keeps a notice open while editing; its action loads the current original', async (open) => {
  const page = await open('focusgroup', {
    entries: [{ key: 'cssw:draft:focusgroup', value: { ...oldDraft, base: 'not-this-original' } }],
  });
  assert.equal(await value(page, '#ed-html'), oldDraft.html, 'the reader still sees their draft');
  let t = await toast(page);
  assert.ok(!t.hidden && /원래 코드가 바뀌었습니다/.test(t.message), `notice shown: ${JSON.stringify(t)}`);
  await caret(page, '#ed-html', 'end');
  await page.keyboard.type(' ');
  t = await toast(page);
  assert.equal(t.hidden, false, `editing leaves the notice open: ${JSON.stringify(t)}`);
  await page.click('#toastAction');
  assert.equal(await value(page, '#ed-html'), await demoHtml(page, 'focusgroup'), 'the action loads the current original');
  t = await toast(page);
  assert.equal(t.action, '실행 취소', `and offers undo: ${JSON.stringify(t)}`);
});

await check('a draft saved without its original says the example may have changed', async (open) => {
  const page = await open('focusgroup', { entries: [{ key: 'cssw:draft:focusgroup', value: oldDraft }] });
  const t = await toast(page);
  assert.ok(!t.hidden && /바뀌었을 수 있습니다/.test(t.message), `notice shown: ${JSON.stringify(t)}`);
});

await check('the hang marker belongs to one tab and is kept only while a same-origin preview is live', async (open) => {
  const page = await open('navigation-source');
  await page.waitForFunction(() => document.querySelector('#frameHost iframe'));
  assert.equal((await ownMarker(page))?.id, 'navigation-source', 'marked while live, after load too');

  const setVisibility = (state) =>
    page.evaluate((s) => {
      Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => s });
      document.dispatchEvent(new Event('visibilitychange'));
    }, state);
  await setVisibility('hidden');
  assert.equal(await ownMarker(page), null, 'removed while the page is hidden');
  await setVisibility('visible');
  assert.equal((await ownMarker(page))?.id, 'navigation-source', 'back when visible');

  await page.click('a[href="#focusgroup"]');
  await current(page, 'focusgroup');
  assert.equal(await ownMarker(page), null, 'removed when a sandboxed preview replaces it');

  // A normal reload is a normal exit: no skip.
  await page.click('a[href="#navigation-source"]');
  await current(page, 'navigation-source');
  await page.reload();
  await page.waitForSelector('#frameHost > *');
  assert.equal(await has(page, '#skippedRun'), false, 'a normal reload runs the demo');
});

await check("this tab's marker from a load that never exited normally skips the autorun", async (open) => {
  const page = await open('navigation-source', {
    tab: 'tab-under-test',
    entries: [{ key: 'cssw:pending:tab-under-test', value: { id: 'navigation-source' }, age: 0 }],
  });
  assert.equal(await has(page, '#skippedRun'), true, 'own marker skips the autorun');
  assert.equal(await ownMarker(page), null, 'the skipped notice clears the marker');
  await page.click('#skippedRun');
  await page.waitForSelector('#frameHost iframe');
  assert.equal((await ownMarker(page))?.id, 'navigation-source', 'running it marks it again');
});

await check("another tab's marker skips the autorun only once that tab stops rewriting it", async (open) => {
  const live = { key: 'cssw:pending:other-live', value: { id: 'navigation-source' }, age: 1000 };
  const page = await open('navigation-source', { entries: [live] });
  assert.equal(await has(page, '#skippedRun'), false, "a live tab's marker does not skip here");
  assert.notEqual(await stored(page, live.key), null, 'and is not removed');

  const orphan = { key: 'cssw:pending:other-dead', value: { id: 'navigation-source' }, age: 60000 };
  const next = await open('navigation-source', { entries: [orphan] });
  assert.equal(await has(next, '#skippedRun'), true, 'an orphaned marker skips the autorun');
  assert.equal(await stored(next, orphan.key), null, 'and is removed');
});

await check('search, prev/next, layout, splitter, description toggle and skip link', async (open) => {
  const page = await open('focusgroup');
  await page.fill('#search', 'navigation');
  const shown = await page.$$eval('.side-link', (as) => as.filter((a) => !a.closest('li').hidden).map((a) => a.getAttribute('href')));
  assert.ok(shown.includes('#navigation-source') && shown.length < 33, `search shows ${shown.length}`);
  await page.fill('#search', 'zzzz-nothing');
  assert.equal(await page.$eval('#sideEmpty', (p) => p.hidden), false);
  await page.fill('#search', '');

  await page.click('#nextBtn');
  await page.waitForFunction(() => location.hash !== '#focusgroup');
  await current(page, (await page.evaluate(() => location.hash)).slice(1));

  await page.click('[data-layout="left"]');
  assert.equal(await page.$eval('#work', (w) => w.dataset.layout), 'left');
  assert.equal(await page.$eval('#splitter', (s) => s.getAttribute('aria-orientation')), 'vertical');
  await page.focus('#splitter');
  await page.keyboard.press('ArrowRight');
  assert.equal(await page.$eval('#splitter', (s) => s.getAttribute('aria-valuenow')), '45');
  assert.equal((await stored(page, 'cssw:prefs')).layout, 'left', 'preferences saved');

  await page.click('#descBtn');
  assert.equal(await page.evaluate(() => document.body.classList.contains('desc-off')), true);

  await page.focus('#skipLink');
  await page.keyboard.press('Enter');
  assert.equal(await page.evaluate(() => document.activeElement?.id), 'ed-html');
});

await check('the drawer takes focus and makes the page behind it inert; narrow screens use tabs', async (open) => {
  const page = await open('focusgroup');
  await page.setViewportSize({ width: 1000, height: 800 });
  await page.click('#menuBtn');
  assert.equal(await page.evaluate(() => document.body.classList.contains('nav-open')), true);
  assert.equal(await page.$eval('#work', (w) => w.inert), true);
  assert.equal(await page.evaluate(() => document.activeElement?.id), 'search', 'focus moves to the search field');
  await page.keyboard.press('Escape');
  assert.equal(await page.evaluate(() => document.body.classList.contains('nav-open')), false);
  assert.equal(await page.$eval('#work', (w) => w.inert), false);

  await page.setViewportSize({ width: 600, height: 900 });
  await page.waitForFunction(() => matchMedia('(max-width: 759px)').matches);
  await page.click('#toggle-css');
  assert.equal(await page.$eval('#pane-css', (p) => p.classList.contains('is-tab')), true);
  assert.equal(await page.evaluate(() => document.activeElement?.id), 'ed-css');
});

await browser.close();
if (pageErrors.length) console.log(`page errors:\n  ${pageErrors.join('\n  ')}`);
process.exit(results.some((r) => r.startsWith('FAIL')) || pageErrors.length ? 1 : 0);
