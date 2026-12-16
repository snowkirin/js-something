#!/usr/bin/env node
// The piano samples come from tonejs.github.io, so the check needs the network.
//
//   pnpm check [--out dir] [--score path]
//
// --score loads one more score file, a real one, and prints what the page read from it.
//
// CHROME_PATH overrides the installed Google Chrome, and PLAYWRIGHT_CORE points at a
// playwright-core elsewhere.
import assert from 'node:assert/strict';
import { mkdirSync, readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { basename, dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { attributes, backup, container, direction, harmony, measure, note, score, zip } from '../test/support.mjs';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2);
const outIdx = args.indexOf('--out');
const out = resolve(outIdx >= 0 ? args[outIdx + 1] : join(tmpdir(), 'my-way-check'));
const scoreIdx = args.indexOf('--score');
const scorePath = scoreIdx >= 0 ? resolve(args[scoreIdx + 1]) : null;
mkdirSync(out, { recursive: true });
const url = pathToFileURL(join(root, 'index.html')).href;
const DPR = 2;

const require = createRequire(import.meta.url);
let pw;
try {
  pw = require(process.env.PLAYWRIGHT_CORE ?? 'playwright-core');
} catch {
  console.error('playwright-core not found: run pnpm install, or set PLAYWRIGHT_CORE to its absolute path');
  process.exit(2);
}
const chrome = process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : { channel: 'chrome' };

/** A lead sheet: melody and chord symbols, so the page adds an accompaniment. Compressed, as .mxl. */
function leadSheet() {
  const chords = [['F', 'major'], ['D', 'minor'], ['Bb', 'major'], ['C', 'dominant']];
  const tune = ['A4 C5 F5 E5', 'D5 C5 A4 F4', 'G4 Bb4 D5 F5', 'E5 D5 C5 Bb4'];
  const measures = Array.from({ length: 8 }, (_, i) =>
    measure(
      i + 1,
      i === 0 ? attributes() : '',
      i === 0 ? direction(['<rehearsal>A</rehearsal>'], '<sound tempo="100"/>') : '',
      i === 4 ? direction(['<rehearsal>B</rehearsal>']) : '',
      harmony(...chords[i % 4]),
      ...tune[i % 4].split(' ').map((pitch) => note(pitch, 1)),
    ),
  );
  const xml = score([measures], '<work><work-title>Check Lead Sheet</work-title></work>');
  return zip([
    { name: 'mimetype', data: 'application/vnd.recordare.musicxml', method: 0 },
    { name: 'META-INF/container.xml', data: container('lead-sheet.musicxml'), method: 8 },
    { name: 'lead-sheet.musicxml', data: xml, method: 8 },
  ]);
}

/** A piano score with both hands written out, so the page adds nothing. Plain XML. */
function pianoScore() {
  const measures = Array.from({ length: 4 }, (_, i) =>
    measure(
      i + 1,
      i === 0 ? attributes({ staves: 2 }) : '',
      i === 0 ? direction([], '<sound tempo="90"/>') : '',
      note(['C5', 'E5', 'D5', 'C5'][i], 4, { staff: 1 }),
      backup(4),
      note(['C3', 'A2', 'G2', 'C3'][i], 4, { voice: 2, staff: 2 }),
    ),
  );
  return Buffer.from(score([measures], '<movement-title>Check Piano</movement-title>'));
}

const results = [];
let failed = false;

/** @param {{ slowSamples?: boolean }} [options] */
async function session(width, height, name, fn, { slowSamples = false } = {}) {
  const browser = await pw.chromium.launch({
    ...chrome,
    headless: true,
    args: [`--force-device-scale-factor=${DPR}`, `--window-size=${width},${height}`],
  });
  // macOS keeps Chrome windows at least 500 px wide, so narrower sizes emulate the viewport.
  const viewport = width < 500 ? { viewport: { width, height }, deviceScaleFactor: DPR } : { viewport: null };
  const page = await (await browser.newContext(viewport)).newPage();
  if (slowSamples) {
    await page.route('https://tonejs.github.io/**', async (route) => {
      await new Promise((r) => setTimeout(r, 1500));
      await route.continue();
    });
  }
  const errors = [];
  page.on('pageerror', (e) => errors.push(`pageerror: ${e.message}`));
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(`console.error: ${m.text()}`);
  });
  await page.goto(url);
  await page.waitForFunction(() => document.getElementById('section')?.textContent === '1절');
  /** @param {string} step @param {() => Promise<void>} body */
  const check = async (step, body) => {
    if (failed) return;
    try {
      await body();
      results.push(`ok    ${name}: ${step}`);
    } catch (e) {
      failed = true;
      results.push(`FAIL  ${name}: ${step}\n      ${String(e.message).split('\n').join('\n      ')}`);
    }
  };
  try {
    await fn(page, check);
    await check('no console errors', async () => assert.deepEqual(errors, []));
  } finally {
    await browser.close();
  }
}

const position = (page) => page.$eval('#seek', (e) => Number(e.value));
const text = (page, id) => page.$eval(`#${id}`, (e) => e.textContent);
const label = (page) => page.getAttribute('#play', 'aria-label');
const state = (page) => page.$eval('#app', (e) => ({ ...(/** @type {HTMLElement} */ (e).dataset) }));
const waitFor = (page, key, value, timeout = 30000) =>
  page.waitForFunction(([k, v]) => document.getElementById('app')?.dataset[k] === v, [key, value], { timeout });
/** Loading a file starts it from 0; the seek bar shows that on the next animation frame. */
const waitForRestart = (page) =>
  page.waitForFunction(() => Number(/** @type {HTMLInputElement} */ (document.getElementById('seek')).value) < 1, null, { timeout: 5000 });
const waitForClock = (page, from = 0) =>
  page.waitForFunction((p) => Number(/** @type {HTMLInputElement} */ (document.getElementById('seek')).value) > p + 0.2, from, { timeout: 10000 });
const renderChord = (page, id) =>
  page.evaluate(async (which) => {
    const ctx = new OfflineAudioContext(2, 44100 * 2, 44100);
    const instrument = WayInstruments.byId[which];
    await instrument.load(ctx);
    /** @type {[number, Part][]} */
    const chord = [[48, 'bass'], [60, 'harmony'], [64, 'harmony'], [67, 'lead']];
    for (const [midi, part] of chord) instrument.strike(ctx, ctx.destination, { t: 0, d: 1, midi, vel: 0.8, part }, 0.05, 1);
    const buffer = await ctx.startRendering();
    let sum = 0;
    let peak = 0;
    let finite = true;
    for (let ch = 0; ch < buffer.numberOfChannels; ch++) {
      for (const x of buffer.getChannelData(ch)) {
        if (!Number.isFinite(x)) finite = false;
        sum += x * x;
        peak = Math.max(peak, Math.abs(x));
      }
    }
    return { rms: Math.sqrt(sum / (buffer.length * buffer.numberOfChannels)), peak, finite };
  }, id);
const SILENCE = 0.005;
const speed = (page, ms) =>
  page.evaluate(async (wait) => {
    const seek = /** @type {HTMLInputElement} */ (document.getElementById('seek'));
    const [p0, t0] = [Number(seek.value), performance.now()];
    await new Promise((r) => setTimeout(r, wait));
    return (Number(seek.value) - p0) / ((performance.now() - t0) / 1000);
  }, ms);
/** A range thumb's centre runs half a thumb in from each end. */
async function clickSeek(page, t) {
  const box = await page.locator('#seek').boundingBox();
  const duration = Number(await page.getAttribute('#seek', 'max'));
  const thumb = 16;
  await page.mouse.click(box.x + thumb / 2 + (t / duration) * (box.width - thumb), box.y + box.height / 2);
}

const BUILTIN_DURATION = '1:46'; // 196 beats at 110 BPM

await session(1440, 900, 'desktop', async (page, check) => {
  await check('renders at device pixel ratio 2 with the built-in accompaniment', async () => {
    assert.deepEqual(await page.evaluate(() => [devicePixelRatio, innerWidth]), [DPR, 1440]);
    assert.equal(await text(page, 'title'), 'My Way');
    assert.equal(await text(page, 'duration'), BUILTIN_DURATION);
    assert.equal(await page.isChecked('input[name=sound][value=piano]'), true, 'the piano is the default');
  });

  await check('play waits for the piano samples, showing progress, then starts the song clock', async () => {
    await page.click('#play');
    assert.deepEqual(await state(page), { transport: 'waiting', sound: 'loading', instrument: 'piano' });
    assert.match(await label(page), /^실제 피아노 불러오는 중 \d+%, 누르면 멈춤$/);
    assert.match(await text(page, 'playProgress'), /^\d+%$/);
    await waitFor(page, 'transport', 'playing');
    assert.deepEqual(await state(page), { transport: 'playing', sound: 'ready', instrument: 'piano' });
    assert.equal(await label(page), '일시정지');
    await waitForClock(page);
    const rate = await speed(page, 1000);
    assert.ok(rate > 0.8 && rate < 1.2, `song speed ${rate}`);
  });

  await check('clicking the seek bar lands in 브리지 and keeps playing', async () => {
    await clickSeek(page, 80);
    await page.waitForTimeout(400);
    assert.equal(await text(page, 'section'), '브리지');
    const p = await position(page);
    assert.ok(Math.abs(p - 80) < 3, `position ${p}`);
    const rate = await speed(page, 1000);
    assert.ok(rate > 0.8 && rate < 1.2, `song speed ${rate} after the seek`);
  });

  await check('tempo 1.4x runs the song clock 1.4 times as fast', async () => {
    await page.focus('#tempo');
    await page.keyboard.press('End');
    assert.equal(await text(page, 'tempoOut'), '1.40×');
    const rate = await speed(page, 2000);
    assert.ok(rate > 1.3 && rate < 1.5, `song speed ${rate} at 1.4x`);
    await page.keyboard.press('Home');
    assert.equal(await text(page, 'tempoOut'), '0.60×');
    const slow = await speed(page, 2000);
    assert.ok(slow > 0.5 && slow < 0.7, `song speed ${slow} at 0.6x`);
  });

  await check('Space pauses and resumes, ArrowRight seeks 5 s', async () => {
    await page.$eval('#tempo', (e) => {
      /** @type {HTMLInputElement} */ (e).value = '1';
      e.dispatchEvent(new Event('input', { bubbles: true }));
    });
    await page.keyboard.press('Space');
    assert.equal(await label(page), '재생');
    await page.waitForTimeout(100);
    const paused = await position(page);
    await page.waitForTimeout(500);
    assert.equal(await position(page), paused);
    await page.locator('#sky').click();
    await page.keyboard.press('ArrowRight');
    await page.waitForTimeout(100);
    assert.ok(Math.abs((await position(page)) - (paused + 5)) < 0.01);
    await page.keyboard.press('Space');
    assert.equal(await label(page), '일시정지');
  });

  for (const [id, how] of [['synth', 'key 1'], ['chip', 'key 2'], ['piano', 'a click']]) {
    await check(`${how} switches to ${id} during playback, and it renders a C major chord`, async () => {
      const before = await position(page);
      if (how === 'a click') await page.click(`label:has(input[value=${id}])`);
      else await page.keyboard.press(how.slice(-1));
      await waitFor(page, 'instrument', id, 5000);
      await waitFor(page, 'sound', 'ready');
      assert.deepEqual(await state(page), { transport: 'playing', sound: 'ready', instrument: id });
      assert.equal(await page.isChecked(`input[name=sound][value=${id}]`), true);
      await waitForClock(page, before);
      const rate = await speed(page, 1000);
      assert.ok(rate > 0.8 && rate < 1.2, `song speed ${rate} after the switch`);
      const chord = await renderChord(page, id);
      results.push(`      ${id}: C major chord rms ${chord.rms.toFixed(4)}, peak ${chord.peak.toFixed(3)}`);
      assert.ok(chord.finite, 'the render holds a non-finite sample');
      assert.ok(chord.rms > SILENCE, `rms ${chord.rms} is silence`);
      await page.waitForTimeout(600);
      await page.screenshot({ path: join(out, `desktop-${id}.png`) });
    });
  }

  await check('the song ends and the transport shows it', async () => {
    const duration = Number(await page.getAttribute('#seek', 'max'));
    await clickSeek(page, duration - 2.5);
    await page.waitForTimeout(400);
    assert.equal(await text(page, 'section'), '코다');
    await page.waitForFunction(() => document.getElementById('play')?.getAttribute('aria-label') === '재생', null, { timeout: 6000 });
    assert.ok(Math.abs((await position(page)) - duration) < 0.01);
    await page.waitForTimeout(2500);
    await page.screenshot({ path: join(out, 'ended.png') });
  });

  await check('a compressed lead sheet (.mxl) loads, gains an accompaniment and plays', async () => {
    await page.locator('#scoreFile').setInputFiles({ name: 'check-lead-sheet.mxl', mimeType: 'application/vnd.recordare.musicxml', buffer: leadSheet() });
    await page.waitForFunction(() => document.getElementById('title')?.textContent === 'Check Lead Sheet');
    assert.equal(await text(page, 'duration'), '0:19');
    assert.equal(await text(page, 'subtitle'), '불러온 악보 · 마디 8개 · 음표 32개 · 코드 기호로 만든 반주');
    assert.equal(await text(page, 'status'), 'check-lead-sheet.mxl을(를) 불러왔습니다. 마디 8개, 음표 32개, 길이 0:19.');
    assert.equal(await page.isVisible('#builtin'), true);
    await page.click('#play');
    await waitFor(page, 'transport', 'playing', 5000);
    await waitForClock(page);
    const rate = await speed(page, 1000);
    assert.ok(rate > 0.8 && rate < 1.2, `song speed ${rate}`);
    assert.equal(await text(page, 'section'), 'A');
    await page.screenshot({ path: join(out, 'lead-sheet.png') });
  });

  await check('a plain piano score (.musicxml) loads during playback and plays as written', async () => {
    await page.locator('#scoreFile').setInputFiles({ name: 'check-piano.musicxml', mimeType: 'application/vnd.recordare.musicxml+xml', buffer: pianoScore() });
    await page.waitForFunction(() => document.getElementById('title')?.textContent === 'Check Piano');
    assert.equal(await text(page, 'duration'), '0:10');
    assert.equal(await text(page, 'subtitle'), '불러온 악보 · 마디 4개 · 음표 8개');
    assert.equal(await label(page), '일시정지');
    await waitForRestart(page);
    await waitForClock(page);
    const rate = await speed(page, 1000);
    assert.ok(rate > 0.8 && rate < 1.2, `song speed ${rate}`);
    await page.screenshot({ path: join(out, 'piano-score.png') });
  });

  await check('a broken file is refused in Korean and the score keeps playing', async () => {
    await page.locator('#scoreFile').setInputFiles({ name: 'broken.mxl', mimeType: 'application/vnd.recordare.musicxml', buffer: Buffer.from('not a score file') });
    await page.waitForFunction(() => document.getElementById('status')?.classList.contains('error'));
    assert.equal(await text(page, 'status'), 'broken.mxl을(를) 불러오지 못했습니다. MusicXML 악보(.mxl, .musicxml)가 아닙니다. 지금 곡을 계속 재생합니다.');
    assert.equal(await text(page, 'title'), 'Check Piano');
    assert.equal(await label(page), '일시정지');
  });

  if (scorePath) {
    await check(`${basename(scorePath)} loads and plays`, async () => {
      await page.locator('#scoreFile').setInputFiles({ name: basename(scorePath), mimeType: 'application/octet-stream', buffer: readFileSync(scorePath) });
      await page.waitForFunction(() => /불러왔습니다|불러오지 못했습니다/.test(document.getElementById('status')?.textContent ?? ''));
      const status = await text(page, 'status');
      const read = status.match(/마디 (\d+)개, 음표 (\d+)개, 길이 (\d+:\d\d)\.$/);
      assert.ok(read, status);
      const seconds = Number(await page.getAttribute('#seek', 'max'));
      results.push(`      score: ${await text(page, 'title')} · 마디 ${read[1]}개 · 음표 ${read[2]}개 · 길이 ${read[3]} (${seconds.toFixed(2)} s)`);
      results.push(`      subtitle: ${await text(page, 'subtitle')}`);
      await waitForRestart(page);
      if ((await label(page)) === '재생') await page.click('#play');
      await waitFor(page, 'transport', 'playing', 5000);
      await waitForClock(page);
      const rate = await speed(page, 1000);
      assert.ok(rate > 0.8 && rate < 1.2, `song speed ${rate}`);
      await page.screenshot({ path: join(out, 'score.png') });
    });
  }

  await check('기본 반주로 돌아가기 brings back the accompaniment', async () => {
    await page.click('#builtin');
    assert.equal(await text(page, 'title'), 'My Way');
    assert.equal(await text(page, 'duration'), BUILTIN_DURATION);
    assert.equal(await text(page, 'status'), '기본 반주로 돌아왔습니다.');
    assert.equal(await page.isVisible('#builtin'), false);
    await page.waitForTimeout(800);
    assert.ok((await position(page)) > 0.3, 'it plays on from the start');
  });
}, { slowSamples: true });

await session(375, 812, 'mobile', async (page, check) => {
  await check('fits 375 px with every control on screen', async () => {
    const m = await page.evaluate(() => ({
      inner: innerWidth,
      scroll: document.documentElement.scrollWidth,
      boxes: ['play', 'restart', 'seek', 'tempo', 'volume', 'sounds', 'openScore'].map((id) => {
        const r = document.getElementById(id)?.getBoundingClientRect();
        return { id, left: r?.left ?? -1, right: r?.right ?? 1e9, bottom: r?.bottom ?? 1e9 };
      }),
    }));
    assert.equal(m.inner, 375);
    assert.ok(m.scroll <= 375, `page scrolls sideways: ${m.scroll}`);
    for (const b of m.boxes) assert.ok(b.left >= 0 && b.right <= 375 && b.bottom <= 812, JSON.stringify(b));
  });

  await check('plays and seeks into 브리지', async () => {
    await page.click('#play');
    await waitFor(page, 'transport', 'playing');
    await clickSeek(page, 85);
    await page.waitForTimeout(1500);
    assert.equal(await text(page, 'section'), '브리지');
    await page.screenshot({ path: join(out, 'mobile.png') });
  });
});

for (const r of results) console.log(r);
console.log(`screenshots: ${out}`);
process.exit(failed ? 1 : 0);
