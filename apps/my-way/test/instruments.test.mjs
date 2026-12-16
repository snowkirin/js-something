import assert from 'node:assert/strict';
import test from 'node:test';
import { load, plain } from './support.mjs';

test('the player offers three instruments, in the order keys 1, 2 and 3 choose them', async () => {
  const { list, byId } = await load(['instruments.js'], 'WayInstruments');
  assert.deepEqual(plain(list.map((i) => [i.id, i.label])), [['synth', 'MIDI 신스'], ['chip', '8비트'], ['piano', '실제 피아노']]);
  for (const instrument of list) {
    assert.equal(byId[instrument.id], instrument);
    assert.ok(instrument.reverb >= 0 && instrument.reverb <= 1, `${instrument.id} reverb ${instrument.reverb}`);
  }
});

test('every piano key from A0 to C8 plays the nearest Salamander sample, tuned to its pitch', async () => {
  const { sampleFor } = await load(['instruments.js'], 'WayInstruments');
  const names = ['A0', ...[1, 2, 3, 4, 5, 6, 7].flatMap((o) => [`C${o}`, `Ds${o}`, `Fs${o}`, `A${o}`]), 'C8'];
  const step = { C: 0, Ds: 3, Fs: 6, A: 9 };
  const midiOf = (name) => step[name.slice(0, -1)] + 12 * (Number(name.at(-1)) + 1);
  const urls = new Set();
  for (let midi = 21; midi <= 108; midi++) {
    const { url, rate } = sampleFor(midi);
    const name = url.match(/^https:\/\/tonejs\.github\.io\/audio\/salamander\/([A-Za-z]+\d)\.mp3$/)?.[1];
    assert.ok(names.includes(name), `MIDI ${midi} plays ${url}`);
    const shift = 12 * Math.log2(rate);
    assert.ok(Math.abs(midiOf(name) + shift - midi) < 1e-9, `MIDI ${midi} plays ${name} shifted ${shift} semitones`);
    assert.ok(Math.abs(shift) <= 1 + 1e-9, `MIDI ${midi} is ${shift} semitones from ${name}`);
    urls.add(url);
  }
  assert.equal(urls.size, 30, 'all 30 samples are used');
});

test('the 8-bit lead and harmony channels are 25% and 12.5% pulse waves', async () => {
  const { pulse } = await load(['instruments.js'], 'WayInstruments');
  for (const duty of [0.25, 0.125]) {
    const { real, imag } = pulse(duty, 64);
    const steps = 4096;
    let high = 0;
    for (let i = 0; i < steps; i++) {
      const theta = (2 * Math.PI * (i + 0.5)) / steps;
      let x = 0;
      for (let n = 1; n < real.length; n++) x += real[n] * Math.cos(n * theta) + imag[n] * Math.sin(n * theta);
      if (x > 0) high++;
    }
    assert.ok(Math.abs(high / steps - duty) < 0.01, `duty ${duty}: high for ${high / steps} of the period`);
  }
});
