import { seeded } from '../core/math';

/** Chords as semitones from the root, then a melody drawn from the same scale. */
interface Tune { name: string; beat: number; root: number; bars: number[][]; melody: (number | null)[]; style: 'pick' | 'waltz' | 'drift' }
const TUNES: Tune[] = [
  {
    name: 'Coast Road', beat: 0.27, root: 48, style: 'pick',
    bars: [[0, 7, 12, 16, 19], [-3, 9, 12, 16, 21], [5, 12, 17, 21, 24], [7, 14, 17, 19, 23]],
    melody: [28, null, 26, 24, null, 21, 24, null, 21, null, 19, null, 21, 24, null, null, 24, null, 26, 28, null, 31, 28, null, 26, null, 24, null, 26, null, null, null],
  },
  {
    name: 'Mikan Waltz', beat: 0.33, root: 50, style: 'waltz',
    bars: [[0, 12, 16, 19], [5, 12, 17, 21], [2, 14, 17, 21], [7, 14, 19, 23]],
    melody: [24, null, null, 26, 28, null, 29, null, 28, 26, null, null, 26, null, 28, 29, null, null, 31, null, 28, 24, null, null],
  },
  {
    name: 'Lights on the Water', beat: 0.46, root: 45, style: 'drift',
    bars: [[0, 7, 15, 19], [-4, 8, 15, 20], [3, 10, 15, 19], [-2, 10, 14, 17]],
    melody: [27, null, null, null, 24, null, 22, null, 24, null, null, null, 19, null, null, null, 22, null, 24, null, 27, null, null, 29, 24, null, null, null, null, null, null, null],
  },
];
export const STATIONS = ['Radio off', ...TUNES.map((t) => t.name)];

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

  constructor(private ctx: AudioContext, to: AudioNode) {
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

  private play(t: Tune, step: number, at: number, sparse: boolean) {
    const per = t.style === 'waltz' ? 6 : 8, bar = t.bars[Math.floor(step / per) % t.bars.length], k = step % per, soft = sparse ? 0.7 : 1;
    if (k === 0) this.pluck(t.root + bar[0] - (t.root + bar[0] > 50 ? 12 : 0), at, 0.5 * soft);
    if (t.style === 'pick' && k) this.pluck(t.root + bar[[0, 2, 3, 1, 4, 2, 3, 1][k]], at, (k === 4 ? 0.3 : 0.2) * soft);
    if (t.style === 'waltz' && (k === 2 || k === 4)) for (let i = 1; i < bar.length; i++) this.pluck(t.root + bar[i], at + i * 0.012, 0.15 * soft);
    if (t.style === 'drift' && k % 2 === 0) this.pluck(t.root + bar[k / 2], at, 0.24 * soft);
    // Second time round the melody comes in; it sits out every third pass
    const pass = Math.floor(step / t.melody.length), m = t.melody[step % t.melody.length];
    if (m !== null && pass % 3 !== 0) this.pluck(t.root + m + (sparse ? 0 : 12), at + (step % 2) * 0.012, 0.34 * soft);
  }

  update(dt: number, station: number, inTruck: boolean) {
    const now = this.ctx.currentTime, onAir = inTruck && station > 0;
    let want = onAir ? station - 1 : -1;
    if (!onAir) { // outdoors: a verse now and then, then quiet
      this.rest -= dt;
      if (this.rest < 0) { this.phrase = this.phrase ? 0 : 1 + Math.floor(Math.random() * 3); this.rest = this.phrase ? 38 : 70 + Math.random() * 60; }
      want = this.phrase - 1;
    }
    this.out.gain.setTargetAtTime(want < 0 ? 0 : onAir ? 0.85 : 0.24, now, want < 0 ? 1.2 : 0.4);
    this.radio.gain.value = 1;
    this.direct.gain.setTargetAtTime(onAir ? 0.12 : 0.7, now, 0.3);
    if (want !== this.tune) { this.tune = want; this.step = 0; this.next = now + 0.15; }
    if (this.tune < 0) return;
    if (this.next < now - 0.5) this.next = now + 0.05; // the tab was asleep
    while (this.next < now + 0.25) { this.play(TUNES[this.tune], this.step++, this.next, !onAir); this.next += TUNES[this.tune].beat; }
  }
}
