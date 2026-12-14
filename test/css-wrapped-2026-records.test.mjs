import assert from 'node:assert/strict';
import {readFile, readdir} from 'node:fs/promises';
import test from 'node:test';
import vm from 'node:vm';

const appRoot = new URL('../apps/css-wrapped-2026/', import.meta.url);

async function sources() {
  const featureFiles = (await readdir(new URL('features/', appRoot))).filter((f) => f.endsWith('.js')).sort();
  const files = ['registry.js', ...featureFiles.map((f) => `features/${f}`)];
  return Promise.all(files.map(async (file) => ({file, code: await readFile(new URL(file, appRoot), 'utf8')})));
}

/** Runs the files the way index.html does, as classic scripts sharing one window. */
async function loadRegistry() {
  const errors = [];
  const ctx = {console: {...console, error: (...a) => errors.push(a.join(' '))}};
  ctx.window = ctx;
  vm.createContext(ctx);
  for (const {file, code} of await sources()) {
    try {
      vm.runInContext(code, ctx, {filename: file});
    } catch (e) {
      errors.push(`${file}: ${e.message}`);
    }
  }
  return {CSSW: ctx.CSSW, errors};
}

test('every CSS Wrapped 2026 record loads and passes validation', async () => {
  const {CSSW, errors} = await loadRegistry();
  assert.deepEqual(errors, []);
  assert.equal(CSSW.features.length, 33);
  const ids = CSSW.features.map((f) => f.id);
  assert.equal(new Set(ids).size, ids.length, 'duplicate ids');
});

test('CSS Wrapped 2026 records keep the source category counts', async () => {
  const {CSSW} = await loadRegistry();
  const counts = {};
  for (const f of CSSW.features) counts[f.cat] = (counts[f.cat] ?? 0) + 1;
  assert.deepEqual(counts, {ui: 2, interaction: 11, layout: 11, productivity: 6, nextgen: 3});
});

/** Every script index.html loads, in its order. */
async function pageScripts() {
  const html = await readFile(new URL('index.html', appRoot), 'utf8');
  const files = [...html.matchAll(/<script src="([^"]+)"><\/script>/g)].map((m) => m[1]);
  return Promise.all(files.map(async (file) => ({file, code: await readFile(new URL(file, appRoot), 'utf8')})));
}

test('index.html loads every feature and shell file, each after the files it uses', async () => {
  const scripts = await pageScripts();
  const loaded = new Set(scripts.map((s) => s.file));
  for (const dir of ['features', 'shell']) {
    for (const f of await readdir(new URL(`${dir}/`, appRoot))) {
      if (f.endsWith('.js')) assert.ok(loaded.has(`${dir}/${f}`), `index.html does not load ${dir}/${f}`);
    }
  }
  assert.equal(scripts.at(-1).file, 'app.js', 'app.js runs last');
  // Every other script only defines things at load time, so running them in page order in one
  // context fails exactly when a file uses a global that a later file defines.
  const ctx = {console: {...console, error() {}}};
  ctx.window = ctx;
  vm.createContext(ctx);
  for (const {file, code} of scripts.slice(0, -1)) {
    assert.doesNotThrow(() => vm.runInContext(code, ctx, {filename: file}), file);
  }
  for (const name of ['ShellUtil', 'ShellHighlight', 'ShellDrafts', 'ShellLayout', 'ShellEditors', 'ShellPreview', 'ShellSidebar', 'ShellDesc']) {
    assert.equal(vm.runInContext(`typeof ${name}`, ctx), 'object', name);
  }
});

// A head tag anywhere in a published page, even inside an attribute, blocks sharing it.
test('CSS Wrapped 2026 page scripts contain no literal head tag', async () => {
  for (const {file, code} of await pageScripts()) {
    assert.doesNotMatch(code, /<head[\s>/]/i, file);
  }
});
