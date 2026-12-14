import test from 'node:test';
import assert from 'node:assert';
import { midiToFreq, midiToName, quantizeToScale, stepDurationSec, createDefaultPattern } from '../src/theory.js';

test('midiToFreq converts A4=69 to 440Hz', () => {
  assert.ok(Math.abs(midiToFreq(69) - 440) < 1e-9);
  assert.ok(Math.abs(midiToFreq(57) - 220) < 1e-9);
});

test('midiToName formats notes', () => {
  assert.equal(midiToName(60), 'C4');
  assert.equal(midiToName(69), 'A4');
});

test('quantizeToScale snaps chromatic notes to C minor', () => {
  assert.equal(quantizeToScale(49, 48, 'minor'), 48); // C# -> C
  assert.equal(quantizeToScale(51, 48, 'minor'), 51); // D# stays D#
});

test('stepDurationSec and default pattern', () => {
  assert.equal(stepDurationSec(120, 4), 0.125);
  const p = createDefaultPattern();
  assert.equal(p.synth.length, 16);
  assert.equal(p.kick.length, 16);
});
