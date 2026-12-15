#!/usr/bin/env node
// Opens index.html from file:// in a real Chrome at device pixel ratio 2 and drives the player:
// play (which waits for the piano samples), seek into the chorus, tempo, keys, a switch to each of
// the three instruments during playback with a C major chord rendered through each into an
// OfflineAudioContext, the ending, loading a generated MIDI file, refusing a broken one, and going
// back to the built-in accompaniment. Fails on any console error, and saves screenshots at
// 1440x900 (one per instrument) and 375x812. The piano samples come from tonejs.github.io, so the
// check needs the network.
//
//   pnpm check [--out dir]
//
// Like css-wrapped-2026's verify.mjs it runs the installed Google Chrome (Playwright's "chrome"
// channel); CHROME_PATH overrides it, and PLAYWRIGHT_CORE points at a playwright-core elsewhere.
import assert from 'node:assert/strict';
import { mkdirSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2);
const outIdx = args.indexOf('--out');
const out = resolve(outIdx >= 0 ? args[outIdx + 1] : join(tmpdir(), 'goose-dream-check'));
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

/** A short original MIDI file: 100 BPM, two markers, eight 4/4 measures of broken chords over a held bass. */
function midiFile() {
  const vlq = (n) => {
    const bytes = [n & 0x7f];
    while ((n >>= 7)) bytes.unshift((n & 0x7f) | 0x80);
    return bytes;
  };
  const text = (s) => [...Buffer.from(s, 'utf8')];
  const chunk = (tag, data) => [...text(tag), (data.length >>> 24) & 255, (data.length >>> 16) & 255, (data.length >>> 8) & 255, data.length & 255, ...data];
  /** Events at absolute ticks, encoded with delta times. @param {[number, number[]][]} events */
  const track = (events) => {
    let last = 0;
    const bytes = events.sort((a, b) => a[0] - b[0] || a[1][0] - b[1][0]).flatMap(([tick, data]) => {
      const delta = tick - last;
      last = tick;
      return [...vlq(delta), ...data];
    });
    return [...bytes, 0, 0xff, 0x2f, 0];
  };
  const PPQ = 480;
  const BAR = 4 * PPQ;
  const conductor = track([
    [0, [0xff, 0x51, 3, 0x09, 0x27, 0xc0]], // 600000 µs per quarter
    [0, [0xff, 0x06, text('도입').length, ...text('도입')]],
    [4 * BAR, [0xff, 0x06, text('절정').length, ...text('절정')]],
  ]);
  const chords = [[48, 60, 64, 67], [45, 57, 60, 64], [41, 53, 57, 60], [43, 55, 59, 62]];
  /** @type {[number, number[]][]} */
  const notes = [];
  const note = (tick, length, key, velocity) => notes.push([tick, [0x90, key, velocity]], [tick + length, [0x80, key, 0]]);
  for (let bar = 0; bar < 8; bar++) {
    const [bass, a, b, c] = chords[bar % 4];
    note(bar * BAR, BAR, bass, 80);
    [a, b, c, a + 12, c, b, a, b].forEach((key, i) => note(bar * BAR + (i * PPQ) / 2, PPQ / 2, key, 70));
  }
  return Buffer.from([...chunk('MThd', [0, 1, 0, 2, PPQ >> 8, PPQ & 255]), ...chunk('MTrk', conductor), ...chunk('MTrk', track(notes))]);
}

const results = [];
let failed = false;

/** @param {{ slowSamples?: boolean }} [options] slowSamples delays each piano sample by 1.5 s */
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
/** What the page reports of the player: transport, sound (ready or loading) and instrument. */
const state = (page) => page.$eval('#app', (e) => ({ ...(/** @type {HTMLElement} */ (e).dataset) }));
const waitFor = (page, key, value, timeout = 30000) =>
  page.waitForFunction(([k, v]) => document.getElementById('app')?.dataset[k] === v, [key, value], { timeout });
/** Waits until the song clock has moved past from: the audio clock runs and notes are scheduled. */
const waitForClock = (page, from = 0) =>
  page.waitForFunction((p) => Number(/** @type {HTMLInputElement} */ (document.getElementById('seek')).value) > p + 0.2, from, { timeout: 10000 });
/** Root mean square, peak and finiteness of a C major chord struck through instrument id into an OfflineAudioContext. */
const renderChord = (page, id) =>
  page.evaluate(async (which) => {
    const ctx = new OfflineAudioContext(2, 44100 * 2, 44100);
    const instrument = GooseInstruments.byId[which];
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
/** Below this a render counts as silence: about -46 dBFS. */
const SILENCE = 0.005;
/** Song seconds per wall-clock second, measured in the page. */
const speed = (page, ms) =>
  page.evaluate(async (wait) => {
    const seek = /** @type {HTMLInputElement} */ (document.getElementById('seek'));
    const [p0, t0] = [Number(seek.value), performance.now()];
    await new Promise((r) => setTimeout(r, wait));
    return (Number(seek.value) - p0) / ((performance.now() - t0) / 1000);
  }, ms);
/** Clicks the seek bar where song time t sits; the thumb's centre runs half a thumb in from each end. */
async function clickSeek(page, t) {
  const box = await page.locator('#seek').boundingBox();
  const duration = Number(await page.getAttribute('#seek', 'max'));
  const thumb = 16;
  await page.mouse.click(box.x + thumb / 2 + (t / duration) * (box.width - thumb), box.y + box.height / 2);
}

await session(1440, 900, 'desktop', async (page, check) => {
  await check('renders at device pixel ratio 2 with a canvas that matches it', async () => {
    const m = await page.evaluate(() => {
      const c = /** @type {HTMLCanvasElement} */ (document.getElementById('sky'));
      const r = c.getBoundingClientRect();
      return { dpr: devicePixelRatio, inner: innerWidth, w: c.width, h: c.height, cw: r.width, ch: r.height };
    });
    assert.equal(m.dpr, DPR);
    assert.equal(m.inner, 1440);
    assert.ok(Math.abs(m.w - m.cw * DPR) <= 1 && Math.abs(m.h - m.ch * DPR) <= 1, JSON.stringify(m));
    assert.equal(await text(page, 'title'), '거위의 꿈');
    assert.equal(await text(page, 'duration'), '4:51');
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

  await check('clicking the seek bar lands in 후렴 and keeps playing', async () => {
    await clickSeek(page, 93);
    await page.waitForTimeout(400);
    assert.equal(await text(page, 'section'), '후렴');
    const p = await position(page);
    assert.ok(Math.abs(p - 93) < 3, `position ${p}`);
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
    await page.waitForTimeout(100); // the seek bar shows the position on the next frame
    const paused = await position(page);
    await page.waitForTimeout(500);
    assert.equal(await position(page), paused);
    await page.locator('#sky').click(); // move focus off the tempo slider, whose arrows are its own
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

  await check('a MIDI file from the file input loads and plays', async () => {
    await page.locator('#midiFile').setInputFiles({ name: 'goose-check.mid', mimeType: 'audio/midi', buffer: midiFile() });
    await page.waitForFunction(() => document.getElementById('title')?.textContent === 'goose-check.mid');
    assert.equal(await text(page, 'duration'), '0:19');
    assert.equal(await page.isVisible('#builtin'), true);
    assert.match(await text(page, 'status'), /불러왔습니다/);
    await page.click('#play');
    await waitFor(page, 'transport', 'playing', 5000);
    await waitForClock(page);
    const rate = await speed(page, 1000);
    assert.ok(rate > 0.8 && rate < 1.2, `song speed ${rate}`);
    assert.equal(await text(page, 'section'), '도입');
    await page.screenshot({ path: join(out, 'midi.png') });
  });

  await check('a broken file is refused in Korean and the MIDI keeps playing', async () => {
    await page.locator('#midiFile').setInputFiles({ name: 'broken.mid', mimeType: 'audio/midi', buffer: Buffer.from('not a midi file') });
    await page.waitForFunction(() => document.getElementById('status')?.classList.contains('error'));
    assert.match(await text(page, 'status'), /broken\.mid을\(를\) 불러오지 못했습니다\. MIDI 파일\(\.mid\)이 아닙니다\./);
    assert.equal(await text(page, 'title'), 'goose-check.mid');
    assert.equal(await label(page), '일시정지');
  });

  await check('기본 반주로 돌아가기 brings back the accompaniment', async () => {
    await page.click('#builtin');
    assert.equal(await text(page, 'title'), '거위의 꿈');
    assert.equal(await text(page, 'duration'), '4:51');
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
      boxes: ['play', 'restart', 'seek', 'tempo', 'volume', 'sounds', 'openMidi'].map((id) => {
        const r = document.getElementById(id)?.getBoundingClientRect();
        return { id, left: r?.left ?? -1, right: r?.right ?? 1e9, bottom: r?.bottom ?? 1e9 };
      }),
    }));
    assert.equal(m.inner, 375);
    assert.ok(m.scroll <= 375, `page scrolls sideways: ${m.scroll}`);
    for (const b of m.boxes) assert.ok(b.left >= 0 && b.right <= 375 && b.bottom <= 812, JSON.stringify(b));
  });

  await check('plays and seeks into 후렴', async () => {
    await page.click('#play');
    await waitFor(page, 'transport', 'playing');
    await clickSeek(page, 95);
    await page.waitForTimeout(1500);
    assert.equal(await text(page, 'section'), '후렴');
    await page.screenshot({ path: join(out, 'mobile.png') });
  });
});

for (const r of results) console.log(r);
console.log(`screenshots: ${out}`);
process.exit(failed ? 1 : 0);
