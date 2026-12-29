import { seeded } from '../core/math';

type Style = 'pick' | 'waltz' | 'drift';
type Line = (number | null)[];
/** One half of a tune: chords as semitones from the root, and what's sung over them. */
interface Part { bars: number[][]; melody: Line }
interface Tune { beat: number; root: number; style: Style; a: Part; b: Part }
const _ = null;
const TUNES: Record<string, Tune> = {
  coast: {
    beat: 0.27, root: 48, style: 'pick',
    a: { bars: [[0, 7, 12, 16, 19], [-3, 9, 12, 16, 21], [5, 12, 17, 21, 24], [7, 14, 17, 19, 23]], melody: [28, _, 26, 24, _, 21, 24, _, 21, _, 19, _, 21, 24, _, _, 24, _, 26, 28, _, 31, 28, _, 26, _, 24, _, 26, _, _, _] },
    b: { bars: [[5, 12, 17, 21, 24], [0, 7, 12, 16, 19], [2, 9, 14, 17, 21], [7, 14, 17, 19, 23]], melody: [29, _, _, 28, 26, _, 24, _, 28, _, _, 26, 24, _, _, _, 26, _, 24, 21, _, 24, 26, _, 31, _, 29, _, 26, _, _, _] },
  },
  mikan: {
    beat: 0.33, root: 50, style: 'waltz',
    a: { bars: [[0, 12, 16, 19], [5, 12, 17, 21], [2, 14, 17, 21], [7, 14, 19, 23]], melody: [24, _, _, 26, 28, _, 29, _, 28, 26, _, _, 26, _, 28, 29, _, _, 31, _, 28, 24, _, _] },
    b: { bars: [[-3, 12, 16, 21], [2, 14, 17, 21], [7, 14, 17, 23], [0, 12, 16, 19]], melody: [33, _, _, 31, 28, _, 29, _, _, _, _, _, 31, _, 29, 26, _, _, 28, _, _, _, _, _] },
  },
  lights: {
    beat: 0.46, root: 45, style: 'drift',
    a: { bars: [[0, 7, 15, 19], [-4, 8, 15, 20], [3, 10, 15, 19], [-2, 10, 14, 17]], melody: [27, _, _, _, 24, _, 22, _, 24, _, _, _, 19, _, _, _, 22, _, 24, _, 27, _, _, 29, 24, _, _, _, _, _, _, _] },
    b: { bars: [[5, 8, 12, 17], [0, 7, 15, 19], [-4, 8, 12, 20], [7, 11, 14, 17]], melody: [29, _, _, _, 27, _, 24, _, 27, _, _, _, _, _, _, _, 24, _, 27, _, 29, _, 31, _, 26, _, _, _, _, _, _, _] },
  },
  route: {
    beat: 0.235, root: 43, style: 'pick',
    a: { bars: [[0, 7, 12, 16, 19], [5, 12, 17, 21, 24], [0, 7, 12, 16, 19], [7, 14, 19, 23, 26]], melody: [_, 24, 26, 28, _, 28, 26, 24, 29, _, 28, _, 24, _, _, _, _, 24, 26, 28, _, 31, 28, 24, 26, _, _, _, _, _, _, _] },
    b: { bars: [[9, 12, 16, 21, 24], [5, 12, 17, 21, 24], [0, 7, 12, 16, 19], [7, 14, 19, 23, 26]], melody: [33, _, 31, 28, _, _, 28, _, 29, _, 28, 26, _, _, _, _, 28, _, 26, 24, _, 19, 24, _, 26, _, 28, _, 26, _, _, _] },
  },
  cedar: {
    beat: 0.38, root: 52, style: 'waltz',
    a: { bars: [[0, 12, 15, 19], [-2, 10, 14, 17], [-4, 8, 12, 15], [-5, 7, 14, 19]], melody: [31, _, _, 27, 26, _, 26, _, _, 22, _, _, 24, _, 27, 31, _, _, 26, _, _, _, _, _] },
    b: { bars: [[3, 15, 19, 22], [-2, 14, 17, 22], [5, 12, 17, 20], [-5, 11, 14, 19]], melody: [34, _, _, 31, _, 27, 29, _, _, _, _, _, 32, _, 31, 29, _, _, 31, _, _, _, _, _] },
  },
  rice: {
    beat: 0.52, root: 48, style: 'drift',
    a: { bars: [[0, 7, 12, 16], [9, 12, 16, 21], [5, 12, 17, 21], [0, 7, 14, 19]], melody: [19, _, 21, _, 24, _, _, _, 21, _, _, _, 16, _, _, _, 19, _, 21, _, 24, _, 26, _, 28, _, _, _, _, _, _, _] },
    b: { bars: [[2, 9, 14, 17], [7, 11, 14, 17], [4, 11, 16, 19], [9, 12, 16, 21]], melody: [29, _, _, 28, 26, _, _, _, 23, _, 26, _, _, _, _, _, 28, _, _, 26, 23, _, _, _, 24, _, _, _, _, _, _, _] },
  },
};
/** What each station plays, over and over but never quite the same way twice. */
const PROGRAMMES: { name: string; list: string[] }[] = [
  { name: 'Coast Road FM', list: ['coast', 'mikan', 'route', 'cedar'] },
  { name: 'Waltz Hour', list: ['mikan', 'cedar', 'rice'] },
  { name: 'Lights on the Water', list: ['lights', 'rice', 'cedar'] },
];
export const STATIONS = ['Radio off', ...PROGRAMMES.map((p) => p.name)];
/** The shape of a performance: i for just the accompaniment, x for making it up. */
const FORM = 'iaabaxbai';
const PENTATONIC = [0, 2, 4, 7, 9], MINOR = [0, 3, 5, 7, 10];

/**
 * Plucked strings, worked out in code: the truck's radio, and a few quiet phrases now and then
 * while you're on foot.
 */
export class Music {
  private out: GainNode;
  private radio: BiquadFilterNode;
  private direct: GainNode;
  private notes = new Map<number, AudioBuffer>();
  private next = 0;
  private step = 0;
  private tune = -1;
  private rest = 25;
  private phrase = 0;

  constructor(private ctx: AudioContext, private to: AudioNode) {
    this.out = ctx.createGain();
    this.out.gain.value = 0;
    // A dashboard speaker: no bass, no sparkle, all charm
    this.radio = ctx.createBiquadFilter(); this.radio.type = 'bandpass'; this.radio.frequency.value = 1100; this.radio.Q.value = 0.45;
    this.direct = ctx.createGain();
    this.out.connect(this.radio).connect(to);
    this.out.connect(this.direct).connect(to);
  }

  /** Karplus-Strong: a burst of noise going round a loop the length of the string. */
  private note(pitch: number) {
    let b = this.notes.get(pitch);
    if (b) return b;
    const rate = this.ctx.sampleRate, f = 440 * 2 ** ((pitch - 69) / 12), n = Math.round(rate / f), len = Math.floor(rate * 2.4), r = seeded(pitch);
    b = this.ctx.createBuffer(1, len, rate);
    const d = b.getChannelData(0);
    let last = 0;
    for (let i = 0; i < n; i++) { last += (r() * 2 - 1 - last) * 0.42; d[i] = last; } // soft fingertip, not a plectrum
    for (let i = n; i < len; i++) d[i] = (d[i - n] + d[Math.max(0, i - n - 1)]) * 0.5 * 0.9975;
    for (let i = 0; i < len; i++) d[i] *= Math.min(1, i / 40) * Math.min(1, (len - i) / 9000);
    this.notes.set(pitch, b);
    return b;
  }
  private pluck(pitch: number, at: number, volume: number) {
    const s = this.ctx.createBufferSource(), g = this.ctx.createGain();
    s.buffer = this.note(pitch); g.gain.value = volume;
    s.connect(g).connect(this.out);
    s.start(at);
  }

  /** Three strings, whether or not anything is playing. */
  sample() {
    [57, 64, 69].forEach((pitch, i) => { const s = this.ctx.createBufferSource(), g = this.ctx.createGain(); s.buffer = this.note(pitch); g.gain.value = 0.34; s.connect(g).connect(this.to); s.start(this.ctx.currentTime + 0.03 + i * 0.16); });
  }
  /** A line made up on the spot: small steps along the scale, landing on the chord as each bar turns. */
  private solo(t: Tune, bars: number[][], seed: number): Line {
    const r = seeded(seed), per = PER[t.style], minor = t.a.bars[0].includes(15), scale = minor ? MINOR : PENTATONIC, near = (v: number) => { let best = v, d = 9; for (let k = v - 3; k <= v + 3; k++) if (scale.includes(((k % 12) + 12) % 12) && Math.abs(k - v) < d) { best = k; d = Math.abs(k - v); } return best; };
    let at = 24;
    return Array.from({ length: bars.length * per }, (_v, i) => {
      const k = i % per;
      if (k === 0) { const chord = bars[Math.floor(i / per)].map((c) => c + 12); at = chord.reduce((a, b) => (Math.abs(b - at) < Math.abs(a - at) ? b : a)); while (at < 19) at += 12; return at; }
      if (r() > (t.style === 'drift' ? 0.3 : 0.5) || k === per - 1) return null;
      at = near(at + (r() < 0.5 ? -1 : 1) * (2 + Math.floor(r() * 3)));
      if (at > 34) at = near(at - 7);
      if (at < 17) at = near(at + 7);
      return at;
    });
  }

  private play(t: Tune, step: number, at: number, sparse: boolean) {
    const per = PER[t.style], len = t.a.bars.length * per, section = Math.floor(step / len), what = FORM[section % FORM.length], part = what === 'b' ? t.b : t.a, bar = part.bars[Math.floor(step / per) % part.bars.length], k = step % per, soft = sparse ? 0.7 : 1;
    if (k === 0) this.pluck(t.root + bar[0] - (t.root + bar[0] > 50 ? 12 : 0), at, 0.5 * soft);
    if (t.style === 'pick' && k) this.pluck(t.root + bar[(section % 2 ? [0, 3, 2, 4, 1, 3, 2, 4] : [0, 2, 3, 1, 4, 2, 3, 1])[k]], at, (k === 4 ? 0.3 : 0.2) * soft);
    if (t.style === 'waltz' && (k === 2 || k === 4)) for (let i = 1; i < bar.length; i++) this.pluck(t.root + bar[i], at + i * 0.012, 0.15 * soft);
    if (t.style === 'drift' && k % 2 === 0) this.pluck(t.root + bar[k / 2], at, 0.24 * soft);
    if (what === 'i') return;
    if (what === 'x' && step % len === 0) this.made = this.solo(t, part.bars, Math.floor(at * 997));
    const m = (what === 'x' ? this.made : part.melody)[step % len];
    if (m === null || m === undefined) return;
    this.pluck(t.root + m + (sparse ? 0 : 12), at + (step % 2) * 0.012, 0.34 * soft);
    // A second player joins in underneath for the last time through
    if (section % FORM.length === 7 && k === 0) this.pluck(t.root + m, at + 0.03, 0.2 * soft);
  }
  private made: Line = [];
  /** Which tune of the programme is on. Every station starts somewhere different. */
  private track = Math.floor(Math.random() * 12);

  /** `hush`: something else is playing, so not even the odd phrase outdoors. */
  update(_dt: number, station: number, inTruck: boolean, hush = false) {
    const now = this.ctx.currentTime, onAir = inTruck && station > 0;
    let want = onAir ? station - 1 : -1;
    if (!onAir) { // outdoors: a verse now and then, then quiet
      this.rest -= _dt;
      if (this.rest < 0) { this.phrase = this.phrase ? 0 : 1 + Math.floor(Math.random() * 3); this.rest = this.phrase ? 38 : 70 + Math.random() * 60; if (this.phrase) this.track++; }
      want = this.phrase - 1;
    }
    if (hush) want = -1;
    this.out.gain.setTargetAtTime(want < 0 ? 0 : onAir ? 0.85 : 0.24, now, want < 0 ? 1.2 : 0.4);
    this.radio.gain.value = 1;
    this.direct.gain.setTargetAtTime(onAir ? 0.12 : 0.7, now, 0.3);
    if (want !== this.tune) { this.tune = want; this.step = onAir ? 0 : 32; this.next = now + 0.15; }
    if (this.tune < 0) return;
    if (this.next < now - 0.5) this.next = now + 0.05; // the tab was asleep
    while (this.next < now + 0.25) {
      const { list } = PROGRAMMES[this.tune % PROGRAMMES.length], t = TUNES[list[this.track % list.length]], length = FORM.length * t.a.bars.length * PER[t.style];
      this.play(t, this.step++, this.next, !onAir);
      this.next += t.beat;
      if (this.step >= length) { this.step = 0; this.track++; this.next += 2.6; } // a breath between tunes
    }
  }
}
/** Steps to a bar. */
const PER: Record<Style, number> = { pick: 8, waltz: 6, drift: 8 };
