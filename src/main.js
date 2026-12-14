import { SynthEngine } from './audio.js';
import { PRESETS, createDefaultPattern, midiToName, quantizeToScale, stepDurationSec } from './theory.js';

const engine = new SynthEngine();
let pattern = createDefaultPattern();
let playing = false;
let currentStep = 0;
let nextNoteTime = 0;
let timerId = null;

const $ = (id) => document.getElementById(id);

function buildUI() {
  // Presets
  const presetSel = $('preset');
  Object.keys(PRESETS).forEach((name) => {
    const opt = document.createElement('option');
    opt.value = name; opt.textContent = name;
    presetSel.appendChild(opt);
  });
  presetSel.onchange = () => {
    const p = PRESETS[presetSel.value];
    Object.entries(p).forEach(([k, v]) => {
      engine.setParam(k, v);
      const el = $(k);
      if (el) el.value = v;
      const lbl = $(`${k}-v`);
      if (lbl) lbl.textContent = v;
    });
  };

  // Bind synth controls
  ['wave1', 'wave2'].forEach((id) => ($(id).onchange = (e) => engine.setParam(id, e.target.value)));
  ['detune', 'cutoff', 'q', 'attack', 'decay', 'sustain', 'release', 'delay', 'volume'].forEach((id) => {
    const el = $(id);
    const sync = () => { $(`${id}-v`).textContent = el.value; engine.setParam(id, Number(el.value)); };
    el.oninput = sync;
    sync();
  });

  $('bpm').oninput = (e) => { pattern.bpm = Number(e.target.value); $('bpm-v').textContent = pattern.bpm; };
  $('swing').oninput = (e) => { pattern.swing = Number(e.target.value); $('swing-v').textContent = pattern.swing; };

  renderSequencer();
  renderKeyboard();
  drawScope();
}

function renderSequencer() {
  const grid = $('seq-grid');
  grid.innerHTML = '';
  const rows = [
    { key: 'synth', label: 'Lead / Bass' },
    { key: 'kick', label: 'Kick' },
    { key: 'snare', label: 'Snare' },
    { key: 'hat', label: 'Hi-Hat' },
  ];
  for (const row of rows) {
    const rEl = document.createElement('div');
    rEl.className = 'seq-row';
    const lbl = document.createElement('span');
    lbl.className = 'row-label';
    lbl.textContent = row.label;
    rEl.appendChild(lbl);

    for (let i = 0; i < 16; i++) {
      const btn = document.createElement('button');
      btn.className = 'step' + (i % 4 === 0 ? ' beat' : '');
      btn.dataset.row = row.key;
      btn.dataset.step = i;
      const val = pattern[row.key][i];
      if (val) btn.classList.add('on');
      if (row.key === 'synth') {
        btn.textContent = val ? midiToName(val) : '·';
        btn.onclick = () => {
          pattern.synth[i] = pattern.synth[i] ? null : quantizeToScale(48 + (i % 8) * 2, 48, 'minor');
          renderSequencer();
        };
        btn.oncontextmenu = (e) => {
          e.preventDefault();
          if (pattern.synth[i] == null) pattern.synth[i] = 48;
          else pattern.synth[i] = ((pattern.synth[i] - 36 + 2) % 24) + 36;
          renderSequencer();
        };
      } else {
        btn.onclick = () => { pattern[row.key][i] = pattern[row.key][i] ? 0 : 1; renderSequencer(); };
      }
      rEl.appendChild(btn);
    }
    grid.appendChild(rEl);
  }
}

function renderKeyboard() {
  const kb = $('keyboard');
  kb.innerHTML = '';
  for (let midi = 48; midi <= 67; midi++) {
    const name = midiToName(midi);
    const sharp = name.includes('#');
    const key = document.createElement('button');
    key.className = 'key' + (sharp ? ' black' : ' white');
    key.textContent = name;
    key.onpointerdown = () => { engine.triggerNote(midi, undefined, 0.35); key.classList.add('active'); };
    key.onpointerup = key.onpointerleave = () => key.classList.remove('active');
    kb.appendChild(key);
  }
}

function scheduler() {
  const lookahead = 0.12;
  while (nextNoteTime < engine.ctx.currentTime + lookahead) {
    const step = currentStep;
    const swingOffset = step % 2 === 1 ? stepDurationSec(pattern.bpm) * pattern.swing : 0;
    const t = nextNoteTime + swingOffset;

    if (pattern.synth[step]) engine.triggerNote(pattern.synth[step], t, stepDurationSec(pattern.bpm) * 1.4);
    if (pattern.kick[step]) engine.triggerDrum('kick', t);
    if (pattern.snare[step]) engine.triggerDrum('snare', t);
    if (pattern.hat[step]) engine.triggerDrum('hat', t);

    const uiStep = step;
    setTimeout(() => {
      document.querySelectorAll('.step.now').forEach((el) => el.classList.remove('now'));
      document.querySelectorAll(`.step[data-step="${uiStep}"]`).forEach((el) => el.classList.add('now'));
    }, Math.max(0, (t - engine.ctx.currentTime) * 1000));

    nextNoteTime += stepDurationSec(pattern.bpm);
    currentStep = (currentStep + 1) % 16;
  }
}

$('play').onclick = () => {
  engine.init();
  playing = !playing;
  $('play').textContent = playing ? '⏹ Stop' : '▶ Play';
  if (playing) {
    currentStep = 0;
    nextNoteTime = engine.ctx.currentTime + 0.05;
    timerId = setInterval(scheduler, 25);
  } else {
    clearInterval(timerId);
    document.querySelectorAll('.step.now').forEach((el) => el.classList.remove('now'));
  }
};

$('randomize').onclick = () => {
  for (let i = 0; i < 16; i++) {
    pattern.synth[i] = Math.random() < 0.6 ? quantizeToScale(48 + Math.floor(Math.random() * 15), 48, 'minor') : null;
    pattern.hat[i] = Math.random() < 0.65 ? 1 : 0;
  }
  renderSequencer();
};

$('export').onclick = () => {
  const blob = new Blob([JSON.stringify({ pattern, params: engine.params }, null, 2)], { type: 'application/json' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = 'synth-daw-patch.json';
  a.click();
  URL.revokeObjectURL(a.href);
};

const KEY_MAP = { a: 48, w: 49, s: 50, e: 51, d: 52, f: 53, t: 54, g: 55, y: 56, h: 57, u: 58, j: 59, k: 60 };
addEventListener('keydown', (e) => {
  if (e.repeat) return;
  if (e.code === 'Space') { e.preventDefault(); $('play').click(); return; }
  const midi = KEY_MAP[e.key.toLowerCase()];
  if (midi) engine.triggerNote(midi, undefined, 0.3);
});

function drawScope() {
  const canvas = $('scope');
  const ctx = canvas.getContext('2d');
  const buf = new Uint8Array(512);
  function loop() {
    ctx.fillStyle = '#0b0e16';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 2;
    ctx.beginPath();
    if (engine.analyser) {
      engine.analyser.getByteTimeDomainData(buf);
      for (let i = 0; i < buf.length; i++) {
        const x = (i / buf.length) * canvas.width;
        const y = (buf[i] / 255) * canvas.height;
        if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
      }
    } else {
      ctx.moveTo(0, canvas.height / 2);
      ctx.lineTo(canvas.width, canvas.height / 2);
    }
    ctx.stroke();
    requestAnimationFrame(loop);
  }
  requestAnimationFrame(loop);
}

buildUI();
