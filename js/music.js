// Chiptune background music (original tunes), sequenced live with the Web Audio API — no music files.
// Voices like an old console: pulse-wave lead, thin pulse arpeggio, triangle bass and noise drums.
import { sfx } from "./audio.js";

const SEMI = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
function freq(name) {
  const m = /^([A-G])(#|b)?(\d)$/.exec(name);
  const n = SEMI[m[1]] + (m[2] === "#" ? 1 : m[2] === "b" ? -1 : 0) + (Number(m[3]) + 1) * 12;
  return 440 * Math.pow(2, (n - 69) / 12);
}
const CHORD = { m: [0, 3, 7], "": [0, 4, 7], dim: [0, 3, 6] };
function chordNotes(ch) {
  const m = /^([A-G])(#|b)?(m|dim)?$/.exec(ch);
  const root = SEMI[m[1]] + (m[2] === "#" ? 1 : m[2] === "b" ? -1 : 0);
  return CHORD[m[3] || ""].map((s) => root + s);
}
const midiFreq = (n) => 440 * Math.pow(2, (n - 69) / 12);

// lead: notes with lengths in eighths ("E5:2"), "-" is a rest, "|" marks bars (8 eighths each)
const TRACKS = {
  // Hầm ngục: A minor, steady and a little ominous
  dungeon: {
    bpm: 132, lead: "p25", drums: true, arp: true, bass: "octave",
    chords: "Am F Dm E Am F Dm E F G Am Am Dm E Am E",
    melody: `E5:2 A4 C5 E5:2 D5 C5 | C5:3 A4 F4:2 A4:2 | D5:2 F5 E5 D5:2 C5 D5 | B4:4 G#4:2 E4:2 |
             A4 C5 E5 A5 G5:2 E5:2 | F5:2 E5 D5 C5:2 A4:2 | D5 E5 F5 D5 E5:2 C5 B4 | B4:2 C5 B4 G#4:4 |
             A5:2 G5 F5 E5:2 C5:2 | D5:2 B4 G4 D5:2 G5:2 | E5:3 D5 C5:2 B4 C5 | A4:4 E5:2 A5:2 |
             F5:2 A5:2 G5 F5 E5 D5 | E5:2 G#5:2 B5:2 G#5:2 | A5:3 G5 E5 C5 A4:2 | B4 C5 D5 B4 G#4:4`,
  },
  // Lửa trại: same theme, slower and soft, no drums
  camp: {
    bpm: 96, lead: "triangle", drums: false, arp: true, bass: "root", vol: 2.2,
    chords: "Am F Dm E Am F Dm E",
    melody: `E5:2 A4 C5 E5:2 D5 C5 | C5:3 A4 F4:2 A4:2 | D5:2 F5 E5 D5:2 C5 D5 | B4:4 G#4:2 E4:2 |
             A4 C5 E5 A5 G5:2 E5:2 | F5:2 E5 D5 C5:2 A4:2 | D5 E5 F5 D5 E5:2 C5 B4 | A4:6 -:2`,
  },
  // Boss: E minor, fast and driving
  boss: {
    bpm: 160, lead: "p25", drums: true, arp: true, bass: "drive",
    chords: "Em Em C D Em Em B B C D Em Em C D B B",
    melody: `E5 E5 G5 E5 B5:2 A5 G5 | F#5:2 G5 F#5 E5:2 D5:2 | E5 E5 G5 E5 C6:2 B5 A5 | B5:2 A5 G5 F#5:2 D5:2 |
             E5:2 B4 E5 G5:2 F#5 E5 | D5:2 E5 F#5 G5:2 A5:2 | B5:2 A5 G5 F#5:2 D#5:2 | F#5:4 D#5:2 B4:2 |
             G5:2 E5 G5 C6:2 G5:2 | A5:2 F#5 A5 D6:2 A5:2 | B5 A5 G5 F#5 E5:2 G5:2 | E5:4 B4:2 E5:2 |
             C6:2 B5 A5 G5:2 E5:2 | D6:2 C6 B5 A5:2 F#5:2 | D#5:2 F#5:2 B5:2 A5:2 | F#5:2 D#5:2 B4:4`,
  },
};

// Second versions, picked at random with the first ones (see GROUPS)
Object.assign(TRACKS, {
  // Hầm ngục 2: D minor, slower and more mysterious
  dungeon2: {
    bpm: 120, lead: "p50", drums: true, arp: true, bass: "fifth",
    chords: "Dm Bb C A Dm Bb Gm A Bb C Dm Dm Gm A Dm A",
    melody: `D5:2 F5 A5 G5:2 F5 E5 | F5:3 D5 Bb4:2 D5:2 | E5:2 G5 F5 E5:2 C5 E5 | C#5:4 A4:2 E5:2 |
             D5 E5 F5 A5 D6:2 C6 A5 | Bb5:2 A5 G5 F5:2 D5:2 | G5 F5 E5 D5 Bb4:2 D5:2 | E5:2 C#5:2 A4:4 |
             D6:2 C6 Bb5 A5:2 F5:2 | E5:2 G5 C6 Bb5:2 G5:2 | A5:3 G5 F5:2 E5 D5 | D5:4 A4:2 D5:2 |
             Bb5:2 A5 G5 D5:2 G5:2 | A5:2 G5 F5 E5:2 C#5:2 | D5 F5 A5 D6 C#6:2 A5:2 | E5 F5 E5 C#5 A4:4`,
  },
  // Lửa trại 2: F major, warm and calm
  camp2: {
    bpm: 88, lead: "triangle", drums: false, arp: true, bass: "root", vol: 2.2,
    chords: "F C Dm Bb F C Bb C",
    melody: `A4:2 C5:2 F5:2 E5 C5 | D5:3 C5 G4:4 | F5:2 E5 D5 A4:2 D5:2 | C5:6 -:2 |
             A4 C5 F5 A5 G5:2 F5:2 | E5:2 D5 C5 G5:4 | F5:2 D5:2 Bb4:2 D5:2 | C5:2 E5:2 G5:4`,
  },
  // Boss 2: A minor, even faster, descending "Am G F E" line
  boss2: {
    bpm: 168, lead: "p50", drums: true, arp: true, bass: "drive",
    chords: "Am G F E Am G F E Dm Am E Am Dm F E E",
    melody: `A5 A5 E5 A5 C6:2 B5 A5 | B5:2 G5 B5 D6:2 B5:2 | A5 A5 F5 A5 C6:2 A5 F5 | G#5:2 E5:2 B4:2 G#5:2 |
             E6:2 D6 C6 B5:2 A5:2 | D6:2 C6 B5 A5:2 G5:2 | C6:2 A5 F5 E5:2 F5 G#5 | B5:4 G#5:2 E5:2 |
             F5 F5 A5 D6 F6:2 E6 D6 | E6:2 C6 A5 E5:2 A5:2 | G#5 A5 B5 C6 D6:2 B5:2 | A5:4 E5:2 A5:2 |
             D6:2 C6 A5 F5:2 A5:2 | C6:2 A5 F5 C5:2 F5:2 | E5 G#5 B5 E6 D6:2 B5:2 | G#5:2 E5:2 B4:4`,
  },
});
// Story cutscenes: D minor lament, slow, soft harp-like arpeggio, no drums
TRACKS.lament = {
  bpm: 62, lead: "triangle", drums: false, arp: true, bass: "root", vol: 2.4,
  chords: "Dm Bb F A Dm Gm A Dm",
  melody: `A4:3 D5 F5:2 E5 D5 | D5:3 C5 Bb4:4 | A4:2 C5 F5 E5:2 D5 C5 | C#5:6 -:2 |
           D5:2 F5 A5 G5:3 F5 | E5:2 D5 Bb4 G4:4 | A4:2 C#5:2 E5:2 G5 F5 | D5:6 -:2`,
};
// Each place has two versions; one is picked at random, and again every time a loop ends
const GROUPS = { dungeon: ["dungeon", "dungeon2"], camp: ["camp", "camp2"], boss: ["boss", "boss2"], story: ["lament"] };

// Turn a track into a list of timed events for one loop
function compile(tr) {
  const e8 = 60 / tr.bpm / 2;
  const ev = [];
  let t = 0;
  for (const tok of tr.melody.replace(/\|/g, " ").split(/\s+/).filter(Boolean)) {
    const [n, len] = tok.split(":");
    const d = (Number(len) || 1) * e8;
    if (n !== "-") ev.push({ t, k: "lead", f: freq(n), d });
    t += d;
  }
  const chords = tr.chords.split(" ");
  chords.forEach((ch, bar) => {
    const notes = chordNotes(ch);
    const t0 = bar * 8 * e8;
    const root = 36 + (notes[0] % 12) + (notes[0] % 12 > 7 ? -12 : 0) + 12;
    for (let i = 0; i < 8; i++) {
      if (tr.bass === "root" && i % 4 === 0) ev.push({ t: t0 + i * e8, k: "bass", f: midiFreq(root), d: e8 * 3.6 });
      if (tr.bass === "fifth") ev.push({ t: t0 + i * e8, k: "bass", f: midiFreq(root + [0, 7, 12, 7][i % 4]), d: e8 * 0.9 });
      if (tr.bass === "octave") ev.push({ t: t0 + i * e8, k: "bass", f: midiFreq(root + (i % 2 ? 12 : 0)), d: e8 * 0.9 });
      if (tr.bass === "drive") {
        ev.push({ t: t0 + i * e8, k: "bass", f: midiFreq(root), d: e8 * 0.45 });
        ev.push({ t: t0 + (i + 0.5) * e8, k: "bass", f: midiFreq(root + (i === 7 ? 12 : 0)), d: e8 * 0.45 });
      }
      if (tr.drums) {
        if (i % 4 === 0) ev.push({ t: t0 + i * e8, k: "kick" });
        if (i % 4 === 2) ev.push({ t: t0 + i * e8, k: "snare" });
        ev.push({ t: t0 + i * e8, k: "hat" });
        if (tr.bass === "drive") ev.push({ t: t0 + (i + 0.5) * e8, k: "hat" });
      }
      if (tr.arp) {
        for (let j = 0; j < 2; j++) {
          const s = i * 2 + j;
          const n = 72 + (notes[[0, 1, 2, 1][s % 4]] % 12);
          ev.push({ t: t0 + (i + j * 0.5) * e8, k: "arp", f: midiFreq(n > 79 ? n - 12 : n), d: e8 * 0.45 });
        }
      }
    }
  });
  return { ev: ev.sort((a, b) => a.t - b.t), len: chords.length * 8 * e8, tr };
}
const COMPILED = Object.fromEntries(Object.entries(TRACKS).map(([k, v]) => [k, compile(v)]));

// Play one event at absolute time t on the given output (the track's own gain)
function playEvent(e, t, out, tr) {
  const s = sfx, v = tr.vol || 1;
  if (e.k === "lead") s.tone(t, e.f, e.f, e.d * 0.95, { type: tr.lead, gain: (tr.lead === "triangle" ? 0.12 : 0.07) * v, attack: 0.01, bus: out, vib: e.d > 0.3 ? 14 : 0, verb: 0.15 });
  else if (e.k === "bass") s.tone(t, e.f, e.f, e.d, { type: "triangle", gain: 0.16 * v, attack: 0.005, bus: out });
  else if (e.k === "arp") s.tone(t, e.f, e.f, e.d, { type: "p12", gain: (tr.drums ? 0.022 : 0.03) * v, attack: 0.003, bus: out });
  else if (e.k === "kick") s.tone(t, 150, 45, 0.13, { type: "sine", gain: 0.42, attack: 0.002, bus: out });
  else if (e.k === "snare") {
    s.noise(t, 0.11, { gain: 0.22, filter: "bandpass", f0: 1900, q: 0.7, bus: out });
    s.tone(t, 230, 180, 0.06, { type: "triangle", gain: 0.1, bus: out });
  } else if (e.k === "hat") s.noise(t, 0.03, { gain: 0.05, filter: "highpass", f0: 7000, bus: out });
}

const pick = (group) => GROUPS[group][(Math.random() * GROUPS[group].length) | 0];

class MusicPlayer {
  constructor() {
    this.cur = null; // { group, name, gain, base, idx }
    this.timer = null;
  }

  get enabled() {
    return sfx.vol.music > 0;
  }

  // Switch to a place's music ("dungeon" | "camp" | "boss"): one of its two versions at random, old music fades out
  play(group) {
    this.wanted = group;
    if (this.cur && this.cur.group === group) return;
    if (!this.enabled || !GROUPS[group]) return;
    sfx.init();
    if (!sfx.ctx) return;
    this.fadeOut();
    const c = sfx.ctx;
    const g = c.createGain();
    g.gain.setValueAtTime(0.0001, c.currentTime);
    g.gain.linearRampToValueAtTime(1, c.currentTime + 0.8);
    g.connect(sfx.musicBus);
    this.cur = { group, name: pick(group), gain: g, base: c.currentTime + 0.1, idx: 0 };
    if (!this.timer) this.timer = setInterval(() => this.pump(), 30);
    this.pump();
  }

  fadeOut() {
    if (!this.cur || !sfx.ctx) return;
    const c = sfx.ctx, g = this.cur.gain;
    g.gain.cancelScheduledValues(c.currentTime);
    g.gain.setValueAtTime(g.gain.value, c.currentTime);
    g.gain.linearRampToValueAtTime(0.0001, c.currentTime + 0.6);
    setTimeout(() => g.disconnect(), 900);
    this.cur = null;
  }

  // Schedule the notes of the next ~0.2 s; when a loop ends, pick the next version at random
  pump() {
    const cur = this.cur;
    if (!cur || !sfx.ctx) return;
    const horizon = sfx.ctx.currentTime + 0.2;
    for (;;) {
      const { ev, len, tr } = COMPILED[cur.name];
      const e = ev[cur.idx];
      const t = cur.base + e.t;
      if (t > horizon) break;
      if (t >= sfx.ctx.currentTime - 0.02 && !sfx.muted) playEvent(e, t, cur.gain, tr);
      if (++cur.idx >= ev.length) {
        cur.idx = 0;
        cur.base += len;
        cur.name = pick(cur.group);
      }
    }
  }

  // Called when the music volume changes: 0 stops the music, above 0 brings it back
  refresh() {
    if (!this.enabled) this.fadeOut();
    else if (!this.cur && this.wanted) this.play(this.wanted);
  }

  // Previews: lay out `loops` loops of a track from time t0 on an offline context already attached to sfx
  renderTo(name, t0, loops = 1) {
    const { ev, len, tr } = COMPILED[name];
    for (let l = 0; l < loops; l++) for (const e of ev) playEvent(e, t0 + l * len + e.t, sfx.musicBus, tr);
    return loops * len;
  }
}

export const music = new MusicPlayer();
