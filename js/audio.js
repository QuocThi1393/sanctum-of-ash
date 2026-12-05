// Sound for Sanctum of Ash, all synthesised with the Web Audio API (no sound files).
// Each skill has its own layered sound: tones with pitch slides, filtered noise and a short room echo.
// Background music lives in music.js and plays through the music bus made here.

class SoundEngine {
  constructor() {
    this.ctx = null;
    this.muted = false;
    // Volumes 0 … 1, kept in the browser (Cài đặt panel)
    this.vol = { master: 0.9, music: 0.7, sfx: 1 };
    try { Object.assign(this.vol, JSON.parse(localStorage.getItem("soa_audio")) || {}); } catch { /* storage unavailable */ }
  }

  setVolume(kind, v) {
    this.vol[kind] = Math.max(0, Math.min(1, v));
    try { localStorage.setItem("soa_audio", JSON.stringify(this.vol)); } catch { /* storage unavailable */ }
    this.applyVolumes();
  }

  applyVolumes() {
    if (!this.master) return;
    this.master.gain.value = this.muted ? 0 : this.vol.master;
    this.musicBus.gain.value = 0.55 * this.vol.music;
    this.sfxBus.gain.value = 0.9 * this.vol.sfx;
  }

  init() {
    if (!this.ctx && typeof window !== "undefined") {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (AC) this.attach(new AC());
    }
    if (this.ctx && this.ctx.state === "suspended") {
      this.ctx.resume().catch(() => {});
    }
  }

  // Output chain: sfx bus + music bus → master → compressor → speakers, plus a shared echo
  attach(ctx) {
    this.ctx = ctx;
    this.waves = {};
    this.noiseBuf = null;
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -14;
    comp.knee.value = 12;
    comp.ratio.value = 4;
    comp.attack.value = 0.004;
    comp.release.value = 0.2;
    comp.connect(ctx.destination);
    this.master = ctx.createGain();
    this.master.gain.value = this.muted ? 0 : 1;
    this.master.connect(comp);
    this.sfxBus = ctx.createGain();
    this.sfxBus.gain.value = 0.9;
    this.sfxBus.connect(this.master);
    this.musicBus = ctx.createGain();
    this.musicBus.gain.value = 0.55;
    this.musicBus.connect(this.master);
    // Small room echo built from decaying noise. Left out in the TV app: it keeps a slow TV processor busy.
    this.verbIn = null;
    if (typeof navigator !== "undefined" && /SanctumTV/.test(navigator.userAgent)) {
      this.applyVolumes();
      return;
    }
    const len = Math.floor(ctx.sampleRate * 1.3);
    const ir = ctx.createBuffer(2, len, ctx.sampleRate);
    for (let ch = 0; ch < 2; ch++) {
      const d = ir.getChannelData(ch);
      for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 3.2);
    }
    const verb = ctx.createConvolver();
    verb.buffer = ir;
    const verbOut = ctx.createGain();
    verbOut.gain.value = 0.32;
    verb.connect(verbOut);
    verbOut.connect(this.master);
    this.verbIn = verb;
    this.applyVolumes();
  }

  toggleMute() {
    this.muted = !this.muted;
    this.applyVolumes();
    return this.muted;
  }

  // True when sounds can be made right now
  ready() {
    if (this.muted || this.vol.sfx <= 0) return false;
    this.init();
    return !!this.ctx;
  }

  // Pulse waves (12.5 %, 25 %, 50 %) like old game consoles
  pulse(duty) {
    if (!this.waves[duty]) {
      const n = 48, re = new Float32Array(n), im = new Float32Array(n);
      for (let k = 1; k < n; k++) re[k] = (2 / (k * Math.PI)) * Math.sin(k * Math.PI * duty);
      this.waves[duty] = this.ctx.createPeriodicWave(re, im);
    }
    return this.waves[duty];
  }

  noiseBuffer() {
    if (!this.noiseBuf) {
      const len = this.ctx.sampleRate * 2;
      this.noiseBuf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const d = this.noiseBuf.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    }
    return this.noiseBuf;
  }

  out(g, verb, bus) {
    g.connect(bus || this.sfxBus);
    if (verb > 0 && this.verbIn) {
      const s = this.ctx.createGain();
      s.gain.value = verb;
      g.connect(s);
      s.connect(this.verbIn);
    }
  }

  // One tone sliding from f0 to f1. type: "sine" | "triangle" | "sawtooth" | "square" | "p12" | "p25" | "p50"
  tone(t, f0, f1, dur, { type = "triangle", gain = 0.1, attack = 0.004, verb = 0, bus = null, vib = 0 } = {}) {
    const c = this.ctx;
    const o = c.createOscillator();
    if (type[0] === "p") o.setPeriodicWave(this.pulse(Number(type.slice(1)) / 100));
    else o.type = type;
    o.frequency.setValueAtTime(f0, t);
    if (f1 && f1 !== f0) o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
    if (vib) {
      const lfo = c.createOscillator(), lg = c.createGain();
      lfo.frequency.value = 5.5;
      lg.gain.value = vib;
      lfo.connect(lg);
      lg.connect(o.detune);
      lfo.start(t);
      lfo.stop(t + dur + 0.05);
    }
    const g = c.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(gain, t + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g);
    this.out(g, verb, bus);
    o.start(t);
    o.stop(t + dur + 0.02);
  }

  // Filtered white noise; the filter sweeps from f0 to f1
  noise(t, dur, { gain = 0.2, filter = "lowpass", f0 = 2000, f1 = 0, q = 1, attack = 0.002, verb = 0, bus = null } = {}) {
    const c = this.ctx;
    const src = c.createBufferSource();
    src.buffer = this.noiseBuffer();
    const fl = c.createBiquadFilter();
    fl.type = filter;
    fl.Q.value = q;
    fl.frequency.setValueAtTime(f0, t);
    if (f1) fl.frequency.exponentialRampToValueAtTime(f1, t + dur);
    const g = c.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(gain, t + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(fl);
    fl.connect(g);
    this.out(g, verb, bus);
    src.start(t, Math.random() * 1.5);
    src.stop(t + dur + 0.02);
  }

  at(when) {
    return when ?? this.ctx.currentTime;
  }

  // ---------- building blocks ----------
  boom(t, size = 1) {
    this.tone(t, 150, 38, 0.25 + 0.3 * size, { type: "sine", gain: 0.55 });
    this.noise(t, 0.35 + 0.35 * size, { gain: 0.5, f0: 2200, f1: 110, verb: 0.25 });
    this.noise(t + 0.02, 0.2, { gain: 0.12, filter: "highpass", f0: 3000 });
  }
  whoosh(t, f0, f1, dur, gain = 0.28) {
    this.noise(t, dur, { gain, filter: "bandpass", f0, f1, q: 1.4, attack: dur * 0.35 });
  }
  clang(t, vol = 1, f = 880) {
    [[1, 0.12, 0.7], [2.76, 0.07, 0.45], [5.4, 0.04, 0.28], [8.93, 0.02, 0.16]].forEach(([m, g, d]) =>
      this.tone(t, f * m, f * m, d, { type: "sine", gain: g * vol, attack: 0.001, verb: 0.2 })
    );
    this.noise(t, 0.04, { gain: 0.12 * vol, filter: "highpass", f0: 4000 });
  }
  arp(t, notes, step, dur, opts) {
    notes.forEach((f, i) => this.tone(t + i * step, f, f, dur, opts));
  }

  // ---------- Paladin ----------
  slash(when) {
    if (!this.ready()) return;
    const t = this.at(when);
    this.whoosh(t, 2600, 700, 0.14, 0.35);
    this.tone(t, 560, 190, 0.1, { type: "sawtooth", gain: 0.05 });
  }
  spin(when) {
    if (!this.ready()) return;
    const t = this.at(when);
    for (let i = 0; i < 3; i++) this.whoosh(t + i * 0.09, 900, 2800, 0.12, 0.24);
    this.tone(t + 0.05, 1320, 1300, 0.4, { type: "sine", gain: 0.05, verb: 0.25 });
    this.tone(t + 0.05, 1980, 1970, 0.3, { type: "sine", gain: 0.03 });
    this.arp(t + 0.12, [523, 784, 1047], 0.05, 0.35, { type: "triangle", gain: 0.06, verb: 0.3 });
  }
  smite(when) {
    if (!this.ready()) return;
    const t = this.at(when);
    this.tone(t, 2000, 700, 0.3, { type: "p25", gain: 0.05, verb: 0.3 });
    this.arp(t, [1047, 1319], 0.06, 0.25, { type: "sine", gain: 0.04 });
  }
  heal(when) {
    if (!this.ready()) return;
    const t = this.at(when);
    this.arp(t, [523, 659, 784, 1047, 1319], 0.07, 0.55, { type: "triangle", gain: 0.07, verb: 0.5 });
    [262, 330, 392].forEach((f) => this.tone(t, f, f, 1.1, { type: "sine", gain: 0.045, attack: 0.25, verb: 0.4 }));
    this.noise(t + 0.1, 0.9, { gain: 0.04, filter: "highpass", f0: 6000, attack: 0.3, verb: 0.4 });
  }
  charge(when) {
    if (!this.ready()) return;
    const t = this.at(when);
    this.noise(t, 0.2, { gain: 0.3, f0: 400, f1: 1800, attack: 0.08 });
    this.tone(t + 0.17, 130, 48, 0.22, { type: "sine", gain: 0.45 });
    this.noise(t + 0.17, 0.12, { gain: 0.25, f0: 700 });
  }

  // ---------- Mage ----------
  bolt(when) {
    if (!this.ready()) return;
    const t = this.at(when);
    this.tone(t, 900, 430, 0.12, { type: "p25", gain: 0.06 });
    this.tone(t, 1800, 2600, 0.07, { type: "sine", gain: 0.03 });
  }
  fireCast(when) {
    if (!this.ready()) return;
    const t = this.at(when);
    this.noise(t, 0.3, { gain: 0.28, f0: 300, f1: 2400, attack: 0.12 });
    this.tone(t, 150, 330, 0.28, { type: "sawtooth", gain: 0.04 });
  }
  explosion(when, size = 1) {
    if (!this.ready()) return;
    this.boom(this.at(when), size);
  }
  frost(when) {
    if (!this.ready()) return;
    const t = this.at(when);
    this.noise(t, 0.16, { gain: 0.3, filter: "highpass", f0: 4500, f1: 1800 });
    for (let i = 0; i < 9; i++) {
      const f = 1800 + Math.random() * 1900;
      this.tone(t + 0.02 + i * 0.03, f, f * 1.02, 0.2, { type: "sine", gain: 0.04, verb: 0.45 });
    }
    this.tone(t, 2700, 1300, 0.55, { type: "sine", gain: 0.04, verb: 0.4 });
    this.tone(t + 0.2, 90, 60, 0.3, { type: "triangle", gain: 0.18 });
  }
  // Charge-up when Thiên Lôi is cast; the strike itself is thunder(t + 0.45)
  thunderCharge(when) {
    if (!this.ready()) return;
    const t = this.at(when);
    this.tone(t, 90, 260, 0.42, { type: "p50", gain: 0.05, vib: 40 });
    this.noise(t, 0.42, { gain: 0.06, filter: "bandpass", f0: 800, f1: 3000, q: 3, attack: 0.3 });
  }
  thunder(when) {
    if (!this.ready()) return;
    const t = this.at(when);
    this.noise(t, 0.09, { gain: 0.6, filter: "highpass", f0: 2500 });
    this.tone(t, 1700, 90, 0.22, { type: "square", gain: 0.08 });
    this.noise(t + 0.02, 1.1, { gain: 0.5, f0: 520, f1: 55, attack: 0.01, verb: 0.3 });
    this.tone(t, 70, 40, 0.6, { type: "sine", gain: 0.35 });
  }
  blink(when) {
    if (!this.ready()) return;
    const t = this.at(when);
    this.tone(t, 300, 2400, 0.13, { type: "sine", gain: 0.08, verb: 0.25 });
    this.tone(t + 0.12, 2400, 600, 0.12, { type: "sine", gain: 0.06, verb: 0.25 });
  }

  // ---------- Alchemist ----------
  flask(when) {
    if (!this.ready()) return;
    const t = this.at(when);
    this.tone(t, 2400, 2350, 0.09, { type: "sine", gain: 0.06, attack: 0.001 });
    this.tone(t, 3600, 3500, 0.06, { type: "sine", gain: 0.03, attack: 0.001 });
    this.noise(t + 0.05, 0.2, { gain: 0.22, filter: "bandpass", f0: 1400, f1: 450, q: 1.2 });
  }
  bubbles(when) {
    if (!this.ready()) return;
    const t = this.at(when);
    for (let i = 0; i < 8; i++) {
      const f = 220 + Math.random() * 260;
      this.tone(t + i * 0.055, f, f * 1.9, 0.07, { type: "sine", gain: 0.09, attack: 0.002 });
    }
    this.noise(t, 0.55, { gain: 0.07, filter: "bandpass", f0: 2400, q: 0.8, attack: 0.15 });
  }
  barrel(when) {
    if (!this.ready()) return;
    const t = this.at(when);
    this.noise(t, 0.18, { gain: 0.06, filter: "highpass", f0: 5000, attack: 0.05 });
    this.boom(t + 0.14, 1.4);
  }
  elixir(when) {
    if (!this.ready()) return;
    const t = this.at(when);
    this.tone(t, 320, 190, 0.08, { type: "sine", gain: 0.12 });
    this.tone(t + 0.12, 320, 190, 0.08, { type: "sine", gain: 0.12 });
    this.arp(t + 0.26, [784, 1047, 1319, 1568], 0.06, 0.4, { type: "triangle", gain: 0.06, verb: 0.45 });
  }
  smoke(when) {
    if (!this.ready()) return;
    const t = this.at(when);
    this.noise(t, 0.38, { gain: 0.32, f0: 1000, f1: 260, attack: 0.02 });
    this.whoosh(t + 0.04, 600, 2200, 0.16, 0.16);
  }

  // ---------- general ----------
  hit(crit = false, when) {
    if (!this.ready()) return;
    const t = this.at(when);
    this.noise(t, 0.05, { gain: 0.24, filter: "bandpass", f0: 1600, q: 1 });
    this.tone(t, 210, 80, 0.08, { type: "triangle", gain: 0.12 });
    if (crit) {
      this.tone(t, 1300, 320, 0.1, { type: "square", gain: 0.06 });
      this.noise(t, 0.16, { gain: 0.3, f0: 1800, f1: 200 });
    }
  }
  hurt(when) {
    if (!this.ready()) return;
    const t = this.at(when);
    this.tone(t, 190, 70, 0.18, { type: "sawtooth", gain: 0.1 });
    this.noise(t, 0.12, { gain: 0.2, f0: 900 });
  }
  coin(when) {
    if (!this.ready()) return;
    const t = this.at(when);
    this.tone(t, 1319, 1319, 0.06, { type: "p25", gain: 0.045 });
    this.tone(t + 0.06, 1760, 1760, 0.14, { type: "p25", gain: 0.045 });
  }
  potion(when) {
    if (!this.ready()) return;
    const t = this.at(when);
    this.tone(t, 420, 250, 0.07, { type: "sine", gain: 0.12 });
    this.tone(t + 0.1, 420, 250, 0.07, { type: "sine", gain: 0.12 });
    this.tone(t + 0.2, 1568, 1600, 0.16, { type: "triangle", gain: 0.05, verb: 0.3 });
  }
  loot(legendary = false, when) {
    if (!this.ready()) return;
    const t = this.at(when);
    if (legendary) this.arp(t, [523, 659, 784, 1047, 1319], 0.07, 0.3, { type: "p50", gain: 0.045, verb: 0.4 });
    else this.tone(t, 784, 1175, 0.13, { type: "triangle", gain: 0.07 });
  }
  levelUp(when) {
    if (!this.ready()) return;
    const t = this.at(when);
    this.arp(t, [523, 659, 784], 0.1, 0.14, { type: "p25", gain: 0.05 });
    this.tone(t + 0.3, 1047, 1047, 0.5, { type: "p25", gain: 0.05, vib: 15, verb: 0.3 });
    this.tone(t, 262, 262, 0.6, { type: "triangle", gain: 0.1 });
  }
  bossRoar(when) {
    if (!this.ready()) return;
    const t = this.at(when);
    this.tone(t, 110, 44, 1.0, { type: "sawtooth", gain: 0.1, vib: 60 });
    this.tone(t, 114, 46, 1.0, { type: "sawtooth", gain: 0.08 });
    this.noise(t, 1.0, { gain: 0.35, f0: 800, f1: 140, attack: 0.08, verb: 0.3 });
  }
  anvil(vol = 1, when) {
    if (!this.ready()) return;
    this.clang(this.at(when), vol);
  }
  upgradeOk(when) {
    if (!this.ready()) return;
    const t = this.at(when);
    this.clang(t, 1);
    this.arp(t + 0.15, [784, 988, 1175, 1568], 0.07, 0.35, { type: "triangle", gain: 0.07, verb: 0.4 });
  }
  upgradeFail(when) {
    if (!this.ready()) return;
    const t = this.at(when);
    this.clang(t, 1, 660);
    this.tone(t + 0.15, 330, 120, 0.45, { type: "sawtooth", gain: 0.06 });
  }
  click(when) {
    if (!this.ready()) return;
    this.tone(this.at(when), 1200, 1200, 0.03, { type: "p25", gain: 0.025 });
  }

  // Older names still used across the game
  cast(when) { this.bolt(when); }
  fireball(when) { this.explosion(when); }
  ice(when) { this.frost(when); }
  lightning(when) { this.thunder(when); }
  holy(when) {
    if (!this.ready()) return;
    this.arp(this.at(when), [784, 1047, 1319], 0.06, 0.35, { type: "triangle", gain: 0.06, verb: 0.4 });
  }
  poison(when) { this.flask(when); }
}

export const sfx = new SoundEngine();
