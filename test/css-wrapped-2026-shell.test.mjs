import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import test from 'node:test';
import vm from 'node:vm';

const appRoot = new URL('../apps/css-wrapped-2026/', import.meta.url);

/** Runs shell files as classic scripts in one context, the way index.html does, and returns a global. */
async function load(files, name) {
  const ctx = vm.createContext({});
  for (const file of files) vm.runInContext(await readFile(new URL(file, appRoot), 'utf8'), ctx, {filename: file});
  return vm.runInContext(name, ctx);
}

const decode = (s) => s.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');

test('the highlighter escapes all source text and keeps it intact', async () => {
  const {highlight} = await load(['shell/highlight.js'], 'ShellHighlight');
  const samples = {
    html: [
      '<img src=x onerror="alert(1)"><p class=a>&amp; &lt;b&gt;</p>',
      '<style>a{color:red}</style><script>if (a < b) document.write("</p>")</script>',
      '<!-- unterminated <b> comment',
      '<div title="unterminated',
    ],
    css: ['a::before { content: "</style><script>alert(1)</script>"; }', '/* <b> */ @media (width < 600px) {', 'a { b: c'],
    js: ['const s = `</script><img src=x onerror=alert(1)>`;', "if (a<b && c>d) x = '<b>';", '/* <i> unterminated', '"<b>'],
  };
  for (const [lang, list] of Object.entries(samples)) {
    for (const src of list) {
      const out = highlight(lang, src);
      const withoutSpans = out.replace(/<span class="t-[a-z]+">/g, '').replace(/<\/span>/g, '');
      assert.doesNotMatch(withoutSpans, /[<>]/, `${lang}: unescaped markup in ${JSON.stringify(src)}`);
      assert.equal(decode(withoutSpans), src, `${lang}: text changed for ${JSON.stringify(src)}`);
    }
  }
});

function memoryStore() {
  const map = new Map();
  return {
    map,
    get: (k) => (map.has(k) ? JSON.parse(map.get(k)) : null),
    set: (k, v) => map.set(k, JSON.stringify(v)),
    del: (k) => map.delete(k),
  };
}

const feature = (demo) => ({id: 'demo', demo});
const v1 = {html: '<p>v1</p>', css: 'p{}', js: ''};
const v2 = {html: '<p>v2</p>', css: 'p{}', js: ''};
const edited = {html: '<p>mine</p>', css: 'p{}', js: ''};

test('a draft becomes stale when its original demo changes', async () => {
  const ShellDrafts = await load(['shell/util.js', 'shell/drafts.js'], 'ShellDrafts');
  const store = memoryStore();

  const before = ShellDrafts.create([feature(v1)], store);
  assert.equal(before.save(feature(v1), edited), true);
  assert.equal(before.staleness(feature(v1)), null);

  const reloaded = ShellDrafts.create([feature(v1)], store);
  assert.deepEqual({...reloaded.code('demo')}, edited);
  assert.equal(reloaded.staleness(feature(v1)), null);

  const updated = ShellDrafts.create([feature(v2)], store);
  assert.equal(updated.has('demo'), true, 'the reader keeps the edited code');
  assert.equal(updated.staleness(feature(v2)), 'changed');

  updated.save(feature(v2), {...edited, js: 'console.log(1)'});
  assert.equal(updated.staleness(feature(v2)), null, 'editing again rebases the draft on the new original');
});

test('drafts saved before fingerprints may be stale', async () => {
  const ShellDrafts = await load(['shell/util.js', 'shell/drafts.js'], 'ShellDrafts');
  const store = memoryStore();
  store.set('cssw:draft:demo', edited);
  assert.equal(ShellDrafts.create([feature(v1)], store).staleness(feature(v1)), 'unknown');
});

test('a draft equal to the original is dropped, on load and on save', async () => {
  const ShellDrafts = await load(['shell/util.js', 'shell/drafts.js'], 'ShellDrafts');
  const store = memoryStore();
  store.set('cssw:draft:demo', {...v2, base: 'old'});
  const drafts = ShellDrafts.create([feature(v2)], store);
  assert.equal(drafts.has('demo'), false);
  assert.equal(store.map.has('cssw:draft:demo'), false);

  drafts.save(feature(v2), edited);
  assert.equal(drafts.save(feature(v2), {...v2}), false);
  assert.equal(drafts.has('demo'), false);
  assert.equal(store.map.has('cssw:draft:demo'), false);
});
