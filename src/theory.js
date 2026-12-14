/** Pure music-theory, step-pattern & preset utilities (testable without Web Audio). */

export const NOTE_NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];

export function midiToFreq(midi) {
  return 440 * 2 ** ((midi - 69) / 12);
}

export function midiToName(midi) {
  const octave = Math.floor(midi / 12) - 1;
  return `${NOTE_NAMES[((midi % 12) + 12) % 12]}${octave}`;
}

export function stepDurationSec(bpm, stepsPerBeat = 4) {
  return 60 / Math.max(20, bpm) / stepsPerBeat;
}

export const SCALES = {
  minor: [0, 2, 3, 5, 7, 8, 10],
  major: [0, 2, 4, 5, 7, 9, 11],
  pentatonic: [0, 3, 5, 7, 10],
  dorian: [0, 2, 3, 5, 7, 9, 10],
};

export function quantizeToScale(midi, rootMidi = 48, scaleName = 'minor') {
  const intervals = SCALES[scaleName] || SCALES.minor;
  const rel = midi - rootMidi;
  const oct = Math.floor(rel / 12);
  const pc = ((rel % 12) + 12) % 12;
  let best = intervals[0];
  let bestDist = Infinity;
  for (const i of intervals) {
    const d = Math.abs(i - pc);
    if (d < bestDist) { bestDist = d; best = i; }
  }
  return rootMidi + oct * 12 + best;
}

export const PRESETS = {
  'Acid Bass': { wave1: 'sawtooth', wave2: 'square', detune: 8, cutoff: 950, q: 9, attack: 0.01, decay: 0.18, sustain: 0.2, release: 0.12, delay: 0.2 },
  'Warm Pad': { wave1: 'sawtooth', wave2: 'triangle', detune: 14, cutoff: 1800, q: 1.5, attack: 0.18, decay: 0.4, sustain: 0.7, release: 0.65, delay: 0.35 },
  'FM Bell': { wave1: 'sine', wave2: 'triangle', detune: 3, cutoff: 5200, q: 1, attack: 0.005, decay: 0.35, sustain: 0.15, release: 0.5, delay: 0.4 },
  'Pluck Lead': { wave1: 'square', wave2: 'sawtooth', detune: 5, cutoff: 2600, q: 3.5, attack: 0.005, decay: 0.22, sustain: 0.25, release: 0.18, delay: 0.28 },
};

export function createDefaultPattern() {
  return {
    bpm: 122,
    swing: 0.08,
    // 16 steps: null or MIDI note number
    synth: [48, null, 55, null, 51, null, 48, 55, 58, null, 55, null, 53, null, 51, 55],
    kick:  [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0],
    snare: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 1],
    hat:   [1, 0, 1, 1, 1, 0, 1, 0, 1, 0, 1, 1, 1, 0, 1, 1],
  };
}
