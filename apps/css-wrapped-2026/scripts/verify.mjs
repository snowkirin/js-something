#!/usr/bin/env node
// Loads registry.js + features/*.js, validates every record, then opens each demo
// (or the full app with --app) in a real Chrome and reports detect() results,
// console errors and a screenshot per feature.
//
//   pnpm verify [--app] [--dpr n] [--out dir] [id|features/x.js ...]
//
// --dpr sets the device pixel ratio (default 2, like most laptop screens; bugs that only show on
// high-density displays, such as canvas scaling, stay hidden at 1). It uses Chrome's real scale
// flag: Playwright's emulated deviceScaleFactor did not reproduce a drawElementImage scaling bug.
//
// Runs the Google Chrome installed on the machine (Playwright's "chrome" channel); CHROME_PATH
// overrides it with another executable. PLAYWRIGHT_CORE points at a playwright-core outside this app.
import { readFileSync, readdirSync, mkdirSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join, resolve, dirname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import vm from 'node:vm';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2);
const app = args.includes('--app');
const outIdx = args.indexOf('--out');
const out = resolve(outIdx >= 0 ? args[outIdx + 1] : join(tmpdir(), 'cssw-verify'));
const dprIdx = args.indexOf('--dpr');
const dpr = dprIdx >= 0 ? Number(args[dprIdx + 1]) : 2;
const filters = args.filter((a, i) => !a.startsWith('--') && args[i - 1] !== '--out' && args[i - 1] !== '--dpr');
const fileFilters = filters.filter((a) => a.endsWith('.js'));
const idFilters = filters.filter((a) => !a.endsWith('.js'));

const loadErrors = [];
const ctx = { console: { ...console, error: (...a) => loadErrors.push(a.join(' ')) } };
ctx.window = ctx;
vm.createContext(ctx);
const run = (rel) => vm.runInContext(readFileSync(join(root, rel), 'utf8'), ctx, { filename: rel });
run('registry.js');
const featureFiles = readdirSync(join(root, 'features')).filter((f) => f.endsWith('.js')).sort();
const fileOf = new Map();
for (const f of featureFiles) {
  const before = new Set(ctx.CSSW.features);
  try {
    run(`features/${f}`);
  } catch (e) {
    loadErrors.push(`features/${f}: ${e.message}`);
  }
  for (const x of ctx.CSSW.features) if (!before.has(x)) fileOf.set(x, `features/${f}`);
}
const { CSSW } = ctx;

let features = CSSW.features;
if (fileFilters.length) features = features.filter((f) => fileFilters.includes(fileOf.get(f)));
if (idFilters.length) features = features.filter((f) => idFilters.includes(f.id));

console.log(`registry: ${CSSW.features.length} features from ${featureFiles.length} files`);
for (const e of loadErrors) console.log(`LOAD/VALIDATE ERROR ${e}`);
if (!features.length) {
  console.log(`no feature matches ${filters.join(' ')}`);
  process.exit(1);
}

const require = createRequire(import.meta.url);
let pw;
try {
  pw = require(process.env.PLAYWRIGHT_CORE ?? 'playwright-core');
} catch {
  console.error('playwright-core not found: run pnpm install, or set PLAYWRIGHT_CORE to its absolute path');
  process.exit(2);
}
const chrome = process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : { channel: 'chrome' };
const [width, height] = app ? [1440, 900] : [1000, 700];
const browser = await pw.chromium.launch({
  ...chrome,
  headless: true,
  args: [`--force-device-scale-factor=${dpr}`, `--window-size=${width},${height}`],
});
const context = await browser.newContext({ viewport: null });
mkdirSync(out, { recursive: true });

let failures = loadErrors.length;
const rows = [];
for (const f of features) {
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(`pageerror: ${e.message}`));
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(`console.error: ${m.text()}`);
  });
  let url;
  if (app) {
    url = `${pathToFileURL(join(root, 'index.html')).href}#${f.id}`;
  } else {
    // <id>.html is the raw document for ad-hoc scripts; the check itself runs it the way
    // the app does, as the srcdoc of a full-size iframe (sandboxed like the app's) in <id>.host.html.
    const doc = CSSW.buildDoc(f.demo);
    writeFileSync(join(out, `${f.id}.html`), doc);
    const sb = CSSW.sandboxFor(f);
    // base-uri 'none' mirrors the hosted page's CSP, which the srcdoc preview inherits.
    const host = `<!DOCTYPE html><meta http-equiv="Content-Security-Policy" content="base-uri 'none'"><style>html,body{margin:0;height:100%}iframe{display:block;border:0;width:100%;height:100%}</style><iframe id="p"${sb ? ` sandbox="${sb}"` : ''}></iframe><script>window.__bridgeErrors=[];addEventListener('message',(e)=>{if(e.source===p.contentWindow&&e.data?.cssw==='console'&&e.data.level==='error')__bridgeErrors.push(e.data.args.join(' '))});p.srcdoc=${JSON.stringify(doc).replace(/<\//g, '<\\/')};</script>`;
    const file = join(out, `${f.id}.host.html`);
    writeFileSync(file, host);
    url = pathToFileURL(file).href;
  }
  await page.goto(url, { waitUntil: 'load' });
  await page.waitForTimeout(1500);
  // Errors raised as window 'error' events in the preview (a ResizeObserver loop, say) never reach
  // the console; the preview's bridge forwards them, so read them where the bridge delivers them.
  const bridged = await page.evaluate(() =>
    window.__bridgeErrors ?? [...document.querySelectorAll('#consoleList li.log-error')].map((li) => li.textContent),
  );
  for (const e of bridged) errors.push(`preview error: ${e}`);
  // The preview is the host's only iframe. Match it by position, not URL: Playwright reports
  // an out-of-process (sandboxed) frame's URL as about:blank. The Frame object survives navigation.
  const preview = page.mainFrame().childFrames()[0];
  let detected;
  try {
    if (!preview) throw new Error('preview iframe not found');
    detected = await preview.evaluate(`(${f.detect.toString()})()`);
  } catch (e) {
    detected = `threw: ${e.message}`;
    errors.push(`detect threw: ${e.message}`);
  }
  await page.screenshot({ path: join(out, `${f.id}${app ? '.app' : ''}.png`) });
  // A link to a fragment must keep the preview on its own document.
  const frag = await preview?.$('a[href^="#"], area[href^="#"]').catch(() => null);
  if (frag) {
    await frag.click({ timeout: 2000 }).catch(() => {});
    await page.waitForTimeout(400);
    const where = await preview.evaluate(() => location.href).catch((e) => `unreadable (${e.message})`);
    if (!String(where).startsWith('about:srcdoc')) errors.push(`fragment link left the preview: ${where}`);
  }
  await page.close();
  if (errors.length) failures++;
  rows.push({ id: f.id, chrome: f.chrome, detect: detected, errors: [...new Set(errors)] });
}
await browser.close();

for (const r of rows) {
  console.log(`${r.errors.length ? 'FAIL' : 'ok  '}  ${r.id.padEnd(34)} chrome=${String(r.chrome).padEnd(4)} detect=${r.detect}`);
  for (const e of r.errors) console.log(`        ${e}`);
}
console.log(`screenshots: ${out}`);
process.exit(failures ? 1 : 0);
