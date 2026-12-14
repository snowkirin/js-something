import assert from 'node:assert/strict';
import {readFile, readdir} from 'node:fs/promises';
import test from 'node:test';
import vm from 'node:vm';

const topicRoot = new URL('../topics/css-wrapped-2026/', import.meta.url);

async function sources() {
  const featureFiles = (await readdir(new URL('features/', topicRoot))).filter((f) => f.endsWith('.js')).sort();
  const files = ['registry.js', ...featureFiles.map((f) => `features/${f}`)];
  return Promise.all(files.map(async (file) => ({file, code: await readFile(new URL(file, topicRoot), 'utf8')})));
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

// A head tag anywhere in a published page, even inside an attribute, blocks sharing it.
test('CSS Wrapped 2026 sources contain no literal head tag', async () => {
  for (const {file, code} of await sources()) {
    assert.doesNotMatch(code, /<head[\s>/]/i, file);
  }
});
