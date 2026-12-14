import { midiToFreq } from './theory.js';

/** Web Audio synthesizer + synthesized drum kit + master delay + analyser. */
export class SynthEngine {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.analyser = null;
    this.delayNode = null;
    this.feedbackNode = null;
    this.delayWet = null;
    this.params = {
      wave1: 'sawtooth', wave2: 'square', detune: 8,
      cutoff: 1600, q: 4,
      attack: 0.01, decay: 0.2, sustain: 0.35, release: 0.25,
      delay: 0.25, volume: 0.65,
    };
  }

  init() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') this.ctx.resume();
      return;
    }
    const AC = window.AudioContext || window.webkitAudioContext;
    this.ctx = new AC();
    this.master = this.ctx.createGain();
    this.master.gain.value = this.params.volume;

    this.analyser = this.ctx.createAnalyser();
    this.analyser.fftSize = 1024;

    // Stereo-feel feedback delay send
    this.delayNode = this.ctx.createDelay(1.0);
    this.delayNode.delayTime.value = 0.28;
    this.feedbackNode = this.ctx.createGain();
    this.feedbackNode.gain.value = 0.35;
    this.delayWet = this.ctx.createGain();
    this.delayWet.gain.value = this.params.delay;

    this.delayNode.connect(this.feedbackNode);
    this.feedbackNode.connect(this.delayNode);
    this.delayNode.connect(this.delayWet);
    this.delayWet.connect(this.master);

    this.master.connect(this.analyser);
    this.analyser.connect(this.ctx.destination);
  }

  setParam(key, val) {
    this.params[key] = val;
    if (!this.ctx) return;
    if (key === 'volume') this.master.gain.setTargetAtTime(val, this.ctx.currentTime, 0.02);
    if (key === 'delay') this.delayWet.gain.setTargetAtTime(val, this.ctx.currentTime, 0.02);
  }

  triggerNote(midi, time = this.ctx.currentTime, dur = 0.22) {
    this.init();
    const t = Math.max(time, this.ctx.currentTime);
    const p = this.params;
    const freq = midiToFreq(midi);

    const osc1 = this.ctx.createOscillator();
    const osc2 = this.ctx.createOscillator();
    osc1.type = p.wave1;
    osc2.type = p.wave2;
    osc1.frequency.setValueAtTime(freq, t);
    osc2.frequency.setValueAtTime(freq, t);
    osc2.detune.setValueAtTime(p.detune, t);

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(Math.min(14000, p.cutoff * 1.8), t);
    filter.frequency.exponentialRampToValueAtTime(Math.max(80, p.cutoff), t + p.attack + p.decay);
    filter.Q.setValueAtTime(p.q, t);

    const env = this.ctx.createGain();
    env.gain.setValueAtTime(0.0001, t);
    env.gain.linearRampToValueAtTime(0.35, t + p.attack);
    env.gain.exponentialRampToValueAtTime(Math.max(0.001, 0.35 * p.sustain), t + p.attack + p.decay);
    const off = t + Math.max(dur, p.attack + 0.02);
    env.gain.setValueAtTime(Math.max(0.001, 0.35 * p.sustain), off);
    env.gain.exponentialRampToValueAtTime(0.0001, off + p.release);

    osc1.connect(filter);
    osc2.connect(filter);
    filter.connect(env);
    env.connect(this.master);
    env.connect(this.delayNode);

    osc1.start(t);
    osc2.start(t);
    const stopAt = off + p.release + 0.03;
    osc1.stop(stopAt);
    osc2.stop(stopAt);
  }

  triggerDrum(kind, time = this.ctx.currentTime) {
    this.init();
    const t = Math.max(time, this.ctx.currentTime);
    if (kind === 'kick') {
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.frequency.setValueAtTime(140, t);
      osc.frequency.exponentialRampToValueAtTime(42, t + 0.14);
      g.gain.setValueAtTime(0.85, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.28);
      osc.connect(g); g.connect(this.master);
      osc.start(t); osc.stop(t + 0.3);
    } else if (kind === 'snare') {
      this._noiseBurst(t, 0.16, 1200, 'highpass', 0.45);
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(190, t);
      osc.frequency.exponentialRampToValueAtTime(90, t + 0.09);
      g.gain.setValueAtTime(0.4, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.12);
      osc.connect(g); g.connect(this.master);
      osc.start(t); osc.stop(t + 0.14);
    } else if (kind === 'hat') {
      this._noiseBurst(t, 0.055, 6500, 'highpass', 0.24);
    }
  }

  _noiseBurst(t, dur, freq, filterType, gainAmt) {
    const len = Math.floor(this.ctx.sampleRate * dur);
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    const filter = this.ctx.createBiquadFilter();
    filter.type = filterType;
    filter.frequency.setValueAtTime(freq, t);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(gainAmt, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    src.connect(filter); filter.connect(g); g.connect(this.master);
    src.start(t);
  }
}
