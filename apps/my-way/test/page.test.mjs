import assert from 'node:assert/strict';
import { readFile, readdir } from 'node:fs/promises';
import test from 'node:test';

const appRoot = new URL('../', import.meta.url);

test('index.html loads every script of the page, each after the scripts it uses', async () => {
  const html = await readFile(new URL('index.html', appRoot), 'utf8');
  const loaded = [...html.matchAll(/<script src="([^"]+)"><\/script>/g)].map((m) => m[1]);
  const scripts = (await readdir(appRoot)).filter((f) => f.endsWith('.js'));
  assert.deepEqual([...loaded].sort(), scripts.sort(), 'index.html loads exactly the scripts in the app folder');
  const uses = { 'audio.js': ['instruments.js'], 'app.js': ['chart.js', 'score.js', 'harmony.js', 'instruments.js', 'audio.js', 'visual.js'] };
  for (const [file, deps] of Object.entries(uses)) {
    for (const dep of deps) assert.ok(loaded.indexOf(dep) < loaded.indexOf(file), `${dep} loads before ${file}`);
  }
});
