import { Music } from './Music';
import { clamp, damp, lerp } from '../core/math';

/** Everything you hear is synthesised: no audio files to load. M toggles mute. */
/** Eleven seconds of rice-field frogs, each with its own pitch and its own idea of when to start. */
function chorus(ctx: AudioContext) {
  const rate = ctx.sampleRate, n = Math.floor(rate * 11), out = ctx.createBuffer(1, n, rate), d = out.getChannelData(0);
  for (let frog = 0; frog < 9; frog++) {
    const pitch = 1050 + ((frog * 377) % 1300), near = 0.25 + ((frog * 7) % 9) / 12, beat = 0.34 + ((frog * 5) % 7) * 0.03;
    for (let at = (frog * 1.37) % 3; at < 10.4; at += 2.2 + ((frog * 3 + Math.floor(at)) % 5) * 0.5) for (let k = 0; k < 4 + (frog % 4); k++) {
      const from = Math.floor((at + k * beat) * rate), long = Math.floor(0.2 * rate);
      for (let i = 0; i < long && from + i < n; i++) {
        const t = i / rate, rasp = Math.max(0, Math.sin(t * 6.283 * (30 + frog))) ** 3, shape = Math.sin((i / long) * Math.PI) ** 0.6;
        d[from + i] += (Math.sin(t * 6.283 * pitch) + 0.45 * Math.sin(t * 6.283 * pitch * 2.02)) * rasp * shape * near * 0.2;
      }
    }
  }
  return out;
}

/** What can be turned up and down on its own. */
export const PARTS = ['music', 'truck', 'effects', 'nature'] as const;
export type Part = (typeof PARTS)[number];
/** Halfway along a slider ought to sound like half. */
export const loud = (k: number) => k * k;

export class Sound {
  private ctx: AudioContext | null = null;
  private master!: GainNode;
  private to!: Record<Part, GainNode>;
  private levels: Record<Part, number> = { music: 1, truck: 1, effects: 1, nature: 1 };
  private noise!: AudioBuffer;
  private engine!: { gain: GainNode; oscs: OscillatorNode[]; filter: BiquadFilterNode; pulse: OscillatorNode };
  private road!: { gain: GainNode; filter: BiquadFilterNode };
  private sea!: GainNode;
  private cicada!: GainNode;
  private frogs!: GainNode;
  private insects!: { filter: BiquadFilterNode; trem: OscillatorNode };
  private rain!: { gain: GainNode; filter: BiquadFilterNode };
  private tyres!: { gain: GainNode; filter: BiquadFilterNode };
  private spray!: { gain: GainNode; filter: BiquadFilterNode };
  /** Sound coming back off the walls of a tunnel. */
  private echo!: GainNode;
  private others!: { gain: GainNode; filter: BiquadFilterNode };
  private gear = 1;
  private wind!: { gain: GainNode; filter: BiquadFilterNode };
  private rpm = 0;
  private muted = false;
  private level = 1;
  private hushed = false;
  private music: Music | null = null;
  private horn: GainNode | null = null;

  start() {
    if (this.ctx) { void this.ctx.resume(); return; }
    let ctx: AudioContext;
    try { ctx = new AudioContext(); } catch { return; }
    this.ctx = ctx;
    // A call, another app or a spell in the background can put it to sleep. The next touch wakes it.
    const wake = () => { if (!document.hidden && ctx.state !== 'running' && ctx.state !== 'closed') void ctx.resume().catch(() => {}); };
    for (const type of ['pointerup', 'keydown', 'visibilitychange'] as const) document.addEventListener(type, wake, true);
    this.master = ctx.createGain();
    this.master.gain.value = this.loudness;
    this.master.connect(ctx.destination);
    this.to = Object.fromEntries(PARTS.map((k) => { const g = ctx.createGain(); g.gain.value = loud(this.levels[k]); g.connect(this.master); return [k, g]; })) as Record<Part, GainNode>;
    this.noise = ctx.createBuffer(1, ctx.sampleRate * 3, ctx.sampleRate);
    const d = this.noise.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;

    // Three-cylinder putter: detuned saws through a low-pass, chopped by a slow pulse
    const gain = ctx.createGain(), filter = ctx.createBiquadFilter(), chop = ctx.createGain(), pulse = ctx.createOscillator(), depth = ctx.createGain();
    gain.gain.value = 0; filter.type = 'lowpass'; filter.frequency.value = 300; filter.Q.value = 1.4;
    chop.gain.value = 0.7; depth.gain.value = 0.3; pulse.type = 'triangle';
    pulse.connect(depth).connect(chop.gain); pulse.start();
    const oscs = (['sawtooth', 'square', 'triangle'] as const).map((type, i) => {
      const o = ctx.createOscillator(), g = ctx.createGain();
      o.type = type; o.detune.value = [0, 9, -7][i]; g.gain.value = [0.35, 0.16, 0.6][i];
      o.connect(g).connect(filter); o.start();
      return o;
    });
    filter.connect(chop).connect(gain).connect(this.to.truck);
    this.engine = { gain, oscs, filter, pulse };

    const loop = (type: BiquadFilterType, freq: number, q: number, part: Part = 'nature') => {
      const src = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
      src.buffer = this.noise; src.loop = true; f.type = type; f.frequency.value = freq; f.Q.value = q; g.gain.value = 0;
      src.connect(f).connect(g).connect(this.to[part]); src.start();
      return { gain: g, filter: f };
    };
    this.road = loop('lowpass', 420, 0.6, 'truck');
    const sea = loop('lowpass', 620, 0.4);
    const swell = ctx.createOscillator(), sd = ctx.createGain();
    const seaOut = ctx.createGain(); // slow breathing of the waves
    swell.frequency.value = 0.12; sd.gain.value = 0.35; seaOut.gain.value = 0.65;
    sea.gain.disconnect(); sea.gain.connect(seaOut).connect(this.to.nature); swell.connect(sd).connect(seaOut.gain); swell.start();
    this.sea = sea.gain;
    const cic = loop('bandpass', 5200, 9), trem = ctx.createOscillator(), td = ctx.createGain(), cOut = ctx.createGain();
    trem.type = 'triangle'; trem.frequency.value = 23; td.gain.value = 0.5; cOut.gain.value = 0.5;
    cic.gain.disconnect(); cic.gain.connect(cOut).connect(this.to.nature); trem.connect(td).connect(cOut.gain); trem.start();
    this.cicada = cic.gain;
    this.insects = { filter: cic.filter, trem };
    const pond = ctx.createBufferSource(); pond.buffer = chorus(ctx); pond.loop = true; this.frogs = ctx.createGain(); this.frogs.gain.value = 0;
    pond.connect(this.frogs).connect(this.to.nature); pond.start();
    this.rain = loop('lowpass', 5000, 0.2);
    this.wind = loop('bandpass', 380, 0.9);
    this.tyres = loop('bandpass', 1050, 5, 'truck');
    this.spray = loop('highpass', 2600, 0.3, 'truck');
    this.others = loop('lowpass', 500, 0.8, 'truck');
    this.echo = ctx.createGain(); this.echo.gain.value = 0;
    const late = ctx.createDelay(0.5), again = ctx.createGain(), dull = ctx.createBiquadFilter();
    late.delayTime.value = 0.13; again.gain.value = 0.52; dull.type = 'lowpass'; dull.frequency.value = 1500;
    this.engine.gain.connect(this.echo); this.road.gain.connect(this.echo); this.spray.gain.connect(this.echo);
    this.echo.connect(late).connect(dull).connect(this.to.truck); dull.connect(again).connect(late);
    this.music = new Music(ctx, this.to.music);
  }

  private get loudness() { return this.muted ? 0 : this.lifted * 0.55 * loud(this.level) * (this.hushed && !this.trying ? 0.25 : 1); }
  private lifted = 1;
  private lifter: [BiquadFilterNode, DynamicsCompressorNode, WaveShaperNode] | null = null;
  /**
   * The radio can't be turned down, so turning down the music turns up the rest of the world instead.
   * On a phone's own speaker a station is some 18 dB over the island, so it takes a lot: level at about
   * half way, and the island well on top by a third.
   */
  lift(on: boolean) {
    const k = on ? 10 ** (Math.min(28, 36 * (1 - this.levels.music)) / 20) : 1, { ctx } = this;
    if (k === this.lifted || !ctx) return;
    this.lifted = k;
    if ((k > 1) !== !!this.lifter) {
      this.master.disconnect(); this.lifter?.forEach((n) => n.disconnect()); this.lifter = null;
      if (k > 1) {
        // The rumble goes, since a small speaker only chokes on it. The rounding off keeps it from crackling, and gives the engine something a small speaker can play.
        const cut = ctx.createBiquadFilter(), even = ctx.createDynamicsCompressor(), round = ctx.createWaveShaper(), n = 1025;
        cut.type = 'highpass'; cut.frequency.value = 170;
        even.threshold.value = -16; even.ratio.value = 5; even.attack.value = 0.004; even.release.value = 0.2;
        round.curve = Float32Array.from({ length: n }, (_, i) => Math.tanh(((i / (n - 1)) * 2 - 1) * 1.6) * 0.85); round.oversample = '2x';
        this.master.connect(cut).connect(even).connect(round).connect(ctx.destination); this.lifter = [cut, even, round];
      } else this.master.connect(ctx.destination);
    }
    this.adjust();
  }
  get mixer() { return this.ctx; }
  private adjust() { if (this.ctx) this.master.gain.setTargetAtTime(this.loudness, this.ctx.currentTime, 0.05); }
  toggleMute() { this.muted = !this.muted; this.adjust(); }
  /** As it is now, 0 to 1, for whatever plays outside the mixer. */
  get volume() { return this.muted ? 0 : loud(this.level) * loud(this.levels.music); }
  /** 0 to 1, as chosen in the menu. */
  setLevel(k: number) { if (k === this.level) return; this.level = k; this.muted = false; this.adjust(); }
  setPart(part: Part, k: number) {
    if (k === this.levels[part]) return;
    this.levels[part] = k; this.muted = false; this.adjust();
    if (this.ctx) this.to[part].gain.setTargetAtTime(loud(k), this.ctx.currentTime, 0.04);
  }
  private trying = 0;
  /** A little of whatever has just been turned up or down, at the loudness it will really be. */
  sample(part: Part | 'all') {
    if (!this.ctx) return;
    clearTimeout(this.trying); this.trying = window.setTimeout(() => { this.trying = 0; this.adjust(); }, 1500); this.adjust();
    if (part === 'music') this.music?.sample(); else if (part === 'truck') { this.setHorn(true); setTimeout(() => this.setHorn(false), 260); } else if (part === 'nature') { this.birds(); this.gull(1); } else this.coin();
  }
  /** Quieter while the game waits. */
  hush(on: boolean) { if (on !== this.hushed) { this.hushed = on; this.adjust(); } }

  update(dt: number, s: { driving: boolean; speed: number; revs: number; load: number; rough: number; coast: number; altitude: number; rain: number; wind: number; night: number; season: number; rice: number; station: number; /** Music is coming from outside the game. */ elsewhere: boolean; slip: number; wet: number; gear: number; inside: number; passing: { near: number; speed: number; big: number } }) {
    if (!this.ctx) return;
    this.music?.update(dt, s.station, s.driving, s.elsewhere);
    const t = this.ctx.currentTime, v = Math.abs(s.speed);
    this.rpm = lerp(this.rpm, s.driving ? 0.03 + s.revs * 1.05 : 0, damp(14, dt));
    const f = 26 + this.rpm * 78;
    this.engine.oscs.forEach((o, i) => o.frequency.setTargetAtTime(f * [1, 2, 0.5][i], t, 0.03));
    this.engine.pulse.frequency.setTargetAtTime(f * 0.5, t, 0.03);
    this.engine.filter.frequency.setTargetAtTime(210 + this.rpm * 720 + s.load * 260, t, 0.05);
    this.engine.gain.gain.setTargetAtTime(s.driving ? 0.15 + s.load * 0.07 : 0, t, 0.12);
    this.road.gain.gain.setTargetAtTime(clamp(v / 17, 0, 1) * (0.09 + s.rough * 9), t, 0.1);
    this.road.filter.frequency.setTargetAtTime(300 + v * 28 + s.rough * 26000, t, 0.1);
    this.tyres.gain.gain.setTargetAtTime(clamp(s.slip * 1.6 - 0.15, 0, 1) * clamp(v / 9, 0, 1) * (s.rough ? 0.02 : 0.16) * (1 - s.wet * 0.7), t, 0.05);
    this.tyres.filter.frequency.setTargetAtTime(820 + v * 22, t, 0.1);
    this.spray.gain.gain.setTargetAtTime(s.inside || s.rough ? 0 : s.wet * clamp(v / 16, 0, 1) * 0.075, t, 0.2);
    this.echo.gain.setTargetAtTime(clamp(s.inside / 12, 0, 1) * 0.75, t, 0.25);
    // Somebody going the other way
    this.others.gain.gain.setTargetAtTime(s.passing.near * (0.16 + s.passing.big * 0.03), t, 0.07);
    this.others.filter.frequency.setTargetAtTime(240 + s.passing.speed * (46 - s.passing.big * 7) + s.wet * 700, t, 0.1);
    if (s.driving && s.gear !== this.gear) this.burst(170, 0.07, 0.11, 'lowpass', 'truck');
    this.gear = s.gear;
    this.sea.gain.setTargetAtTime(0.2 * clamp(1 - s.coast / 85, 0.04, 1), t, 0.6);
    // Drumming on the cab roof is duller than rain in the open
    this.rain.gain.gain.setTargetAtTime(s.rain * (s.driving ? 0.17 : 0.13), t, 0.8);
    this.rain.filter.frequency.setTargetAtTime(s.driving ? 1300 : 5200, t, 0.3);
    this.wind.gain.gain.setTargetAtTime(clamp(s.wind - 0.7, 0, 2) * 0.085 * (1 + Math.sin(t * 0.7) * 0.35), t, 0.9);
    this.wind.filter.frequency.setTargetAtTime(300 + s.wind * 90 + Math.sin(t * 0.43) * 70, t, 0.6);
    // Cicadas by day, crickets by night, nobody in the rain
    this.insects.filter.frequency.setTargetAtTime(s.night > 0.5 ? 4100 : 5200, t, 1);
    this.insects.trem.frequency.setTargetAtTime(s.night > 0.5 ? 11 : 23, t, 1);
    const T = s.season, near = (a: number, w: number) => Math.max(0, 1 - Math.abs(((T - a + 6) % 4) - 2) / w);
    // Cicadas are a summer thing, and crickets take over from them; snow leaves nothing to hear at all
    const chorus = clamp((s.night > 0.5 ? near(1.9, 1.15) : near(1.5, 0.75)) * 1.6, 0, 1), croak = clamp(near(1.05, 0.95) * 1.8, 0, 1);
    this.cicada.gain.setTargetAtTime((s.night > 0.5 ? 0.06 : 0.085) * chorus * (1 - clamp(s.rain * 3, 0, 1)) * clamp((s.coast - 25) / 60, 0.12, 1) * (s.driving ? 0.6 : 1) * (1 - s.rice * s.night * 0.7), t, 0.8);
    // Frogs in the rice from dusk, and all day when it's wet
    this.frogs.gain.setTargetAtTime(croak * s.rice ** 1.4 * Math.max(clamp(s.night * 1.6, 0, 1), clamp(s.rain * 1.2 + s.wet * 0.5, 0, 0.7)) * (s.driving ? 0.2 : 0.3), t, 0.7);
  }

  private burst(freq: number, length: number, volume: number, type: BiquadFilterType = 'lowpass', part: Part = 'effects') {
    if (!this.ctx) return;
    const c = this.ctx, src = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(), t = c.currentTime;
    src.buffer = this.noise; src.loop = true; f.type = type; f.frequency.value = freq;
    g.gain.setValueAtTime(volume, t); g.gain.exponentialRampToValueAtTime(0.0008, t + length);
    src.connect(f).connect(g).connect(this.to[part]);
    src.start(t, Math.random() * 2, length + 0.05);
  }
  private chirp(from: number, to: number, length: number, volume: number, delay = 0, part: Part = 'effects') {
    if (!this.ctx) return;
    const o = this.ctx.createOscillator(), g = this.ctx.createGain(), t = this.ctx.currentTime + delay;
    o.type = 'triangle'; o.frequency.setValueAtTime(from, t); o.frequency.exponentialRampToValueAtTime(to, t + length);
    g.gain.setValueAtTime(0.0008, t); g.gain.exponentialRampToValueAtTime(volume, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0008, t + length);
    o.connect(g).connect(this.to[part]); o.start(t); o.stop(t + length + 0.05);
  }
  /** Both axles over a gap in the road. */
  joint(speed: number) { const k = clamp(speed / 16, 0.2, 1); this.burst(190, 0.09, 0.2 * k, 'lowpass', 'truck'); setTimeout(() => this.burst(170, 0.09, 0.17 * k, 'lowpass', 'truck'), 1900 / speed); }
  /** A projector, a tooth at a time. */
  reel() { this.burst(2600, 0.03, 0.022, 'bandpass'); }
  /** An upright piano that has been in the hall a long time. */
  key(f: number, soft = 1) { this.chirp(f, f * 0.998, 0.75, 0.045 * soft); this.chirp(f * 2.01, f * 2, 0.3, 0.012 * soft); }
  grunt() { for (const d of [0, 0.17]) this.chirp(96 - d * 60, 62, 0.13, 0.17, d); this.burst(420, 0.2, 0.12, 'bandpass'); }
  yip() { this.chirp(720, 1180, 0.09, 0.06); this.chirp(1100, 640, 0.13, 0.05, 0.1); }
  coin() { this.chirp(1320, 1318, 0.16, 0.1); this.chirp(1760, 1757, 0.34, 0.1, 0.075); }
  /** Something finished, and somebody pleased about it. */
  done() { [523, 659, 784, 1047].forEach((f, i) => this.chirp(f, f * 0.999, 0.5, 0.09, i * 0.09)); }
  /** The coast boat's horn: two notes that don't quite agree. */
  foghorn() { this.chirp(164, 162, 1.5, 0.2); this.chirp(207, 205, 1.5, 0.15, 0.04); this.chirp(82, 81, 1.4, 0.14); }
  bell() { for (const d of [0, 0.42]) { this.chirp(1244, 1240, 1.1, 0.12, d); this.chirp(2630, 2622, 0.6, 0.05, d); } }
  paper() { this.burst(3800, 0.1, 0.12, 'highpass'); }
  /** Rubber on paper, leaned on. */
  stamp() { this.thud(2.2); this.burst(900, 0.07, 0.2); }
  rustle() { this.burst(2400, 0.16, 0.14, 'bandpass'); setTimeout(() => this.burst(3000, 0.12, 0.09, 'bandpass'), 90); }
  /** Hammer on wood. */
  knock() { this.burst(1250, 0.05, 0.3); this.burst(330, 0.09, 0.28); setTimeout(() => { this.burst(1350, 0.05, 0.24); this.burst(350, 0.08, 0.22); }, 210); }
  /** Bark on poles, all the way down the hill. */
  logSlide() { this.burst(260, 2.6, 0.2, 'bandpass'); this.burst(620, 2.2, 0.07, 'bandpass'); for (let i = 0; i < 9; i++) setTimeout(() => this.burst(150 + (i % 3) * 40, 0.12, 0.16), i * i * 34 + 60); }
  logRoll() { for (let i = 0; i < 5; i++) setTimeout(() => this.burst(170 - i * 12, 0.13, 0.2 - i * 0.025), i * 150); }
  creak() { this.chirp(190, 128, 0.32, 0.05); this.chirp(150, 205, 0.26, 0.045, 0.3); }
  /** A big blade getting up to speed, going through something, and coming out of the other side. */
  saw(seconds: number) {
    if (!this.ctx) return; const c = this.ctx, t = c.currentTime, g = c.createGain(), f = c.createBiquadFilter();
    f.type = 'bandpass'; f.frequency.value = 1500; f.Q.value = 0.8; g.gain.setValueAtTime(0.0008, t); g.gain.exponentialRampToValueAtTime(0.05, t + 0.6); g.gain.setValueAtTime(0.05, t + 0.75); g.gain.linearRampToValueAtTime(0.1, t + 1); g.gain.setValueAtTime(0.1, t + seconds); g.gain.exponentialRampToValueAtTime(0.0008, t + seconds + 2.2);
    for (const [type, k] of [['sawtooth', 1], ['square', 1.505]] as const) { const o = c.createOscillator(); o.type = type; o.frequency.setValueAtTime(80 * k, t); o.frequency.exponentialRampToValueAtTime(330 * k, t + 0.7); o.frequency.linearRampToValueAtTime(265 * k, t + 1.1); o.frequency.setValueAtTime(265 * k, t + seconds - 0.2); o.frequency.linearRampToValueAtTime(330 * k, t + seconds + 0.1); o.frequency.exponentialRampToValueAtTime(60 * k, t + seconds + 2.2); o.connect(f); o.start(t); o.stop(t + seconds + 2.3); }
    f.connect(g).connect(this.to.effects); for (let i = 0; i < seconds * 5; i++) setTimeout(() => this.burst(2600, 0.2, 0.05, 'highpass'), 700 + i * 200);
  }
  dig() { this.burst(520, 0.16, 0.2); setTimeout(() => this.burst(700, 0.1, 0.12), 150); }
  pour() { this.burst(1700, 0.7, 0.13, 'bandpass'); }
  splash(big: boolean) { this.burst(big ? 1300 : 2100, big ? 0.5 : 0.22, big ? 0.24 : 0.12, 'bandpass'); }
  /** One sweep of a wooden oar: a creak, and then water. */
  oar(hard: boolean) { this.chirp(196 + Math.random() * 24, 150, 0.09, 0.022); this.burst(hard ? 1100 : 850, 0.34, hard ? 0.075 : 0.05, 'bandpass'); }
  gull(near: number) { const f = 1150 + Math.random() * 260, v = 0.035 * near; for (let i = 0; i < 2 + Math.floor(Math.random() * 3); i++) this.chirp(f * (1.18 - i * 0.03), f * 0.76, 0.2, v, i * 0.27, 'nature'); }
  mew() { const f = 640 + Math.random() * 160; this.chirp(f, f * 1.35, 0.13, 0.03, 0, 'nature'); this.chirp(f * 1.35, f * 0.86, 0.24, 0.026, 0.12, 'nature'); }
  /** A big old bell, and a long way for it to go. */
  gong() { for (const [k, v, l] of [[1, 0.17, 5], [2.02, 0.08, 3.6], [2.76, 0.05, 2.4], [5.4, 0.025, 1]]) this.chirp(118 * k, 117.4 * k, l, v); this.burst(300, 0.12, 0.2); }
  /** The evening cicada: a long falling run, like somebody winding down a very small clock. */
  higurashi() { const f = 4000 + Math.random() * 500, far = 0.3 + Math.random() * 0.7; for (let i = 0; i < 17; i++) this.chirp(f * (1 - i * 0.006), f * (0.94 - i * 0.006), 0.1, 0.02 * far * Math.min(1, (i + 2) / 5) * (1 - i / 22), i * (0.115 + i * 0.0035), 'nature'); }
  /** The bush warbler, who means it is spring: one long note, and then a flourish. */
  warbler() { const f = 1850 + Math.random() * 250; this.chirp(f, f * 1.01, 0.85, 0.02, 0, 'nature'); this.chirp(f * 1.35, f * 1.9, 0.11, 0.03, 0.92, 'nature'); this.chirp(f * 1.9, f * 1.3, 0.13, 0.03, 1.04, 'nature'); this.chirp(f * 1.5, f * 1.45, 0.24, 0.026, 1.18, 'nature'); }
  /** Two small birds, heard now and then. */
  birds() { const f = 2300 + Math.random() * 900; for (let i = 0; i < 3 + Math.random() * 3; i++) this.chirp(f * (1 + Math.random() * 0.2), f * (0.8 + Math.random() * 0.5), 0.09, 0.022, i * 0.13, 'nature'); }
  step(soft: boolean) { this.burst(soft ? 420 : 900, 0.09, soft ? 0.13 : 0.1); }
  thud(strength: number) {
    this.burst(260, 0.16, clamp(strength * 0.14, 0.05, 0.5));
    if (!this.ctx) return;
    const o = this.ctx.createOscillator(), g = this.ctx.createGain(), t = this.ctx.currentTime;
    o.frequency.setValueAtTime(150, t); o.frequency.exponentialRampToValueAtTime(60, t + 0.12);
    g.gain.setValueAtTime(clamp(strength * 0.09, 0.03, 0.3), t); g.gain.exponentialRampToValueAtTime(0.0008, t + 0.16);
    o.connect(g).connect(this.to.effects); o.start(t); o.stop(t + 0.18);
  }
  thunder(delay: number, near: number) {
    setTimeout(() => {
      if (near > 0.6) this.burst(1500, 0.5, 0.16 * near, 'lowpass', 'nature');
      this.burst(170, 2.6 + (1 - near) * 2, 0.55 + near * 0.5, 'lowpass', 'nature');
      setTimeout(() => this.burst(110, 3.5, 0.6, 'lowpass', 'nature'), 450);
    }, delay * 1000);
  }
  /** A gate of the truck's bed: latches, then the drop, or up and home. */
  gate(open: boolean) { this.burst(2100, 0.04, 0.16, 'bandpass'); setTimeout(() => this.burst(1700, 0.04, 0.14, 'bandpass'), 90); setTimeout(() => { this.thud(open ? 2.6 : 1.8); this.burst(900, 0.14, 0.12, 'bandpass'); }, open ? 560 : 640); }
  door() { this.burst(520, 0.12, 0.3); setTimeout(() => this.thud(2.4), 320); }

  /** Somebody else's horn: short, and rather apologetic. */
  toot(near: number) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    for (const f of [392, 494]) { const o = this.ctx.createOscillator(), g = this.ctx.createGain(); o.type = 'square'; o.frequency.value = f; g.gain.setValueAtTime(0.05 * near, t); g.gain.setTargetAtTime(0, t + 0.16, 0.03); o.connect(g).connect(this.to.truck); o.start(t); o.stop(t + 0.4); }
  }

  private stall: { out: GainNode; until: number; steam: GainNode } | null = null;
  /**
   * The sweet potato song, off a loudspeaker on the roof: "ishi ya-ki imo", three notes and a good
   * deal of patience. A reedy voice through two moving vowels, squashed into a tin horn.
   */
  setSong(on: boolean, close: number) {
    if (!this.ctx) return;
    const c = this.ctx, now = c.currentTime;
    if (!on) {
      if (this.stall) { const s = this.stall; this.stall = null; s.out.gain.setTargetAtTime(0, now, 0.05); s.steam.gain.setTargetAtTime(0, now, 0.05); setTimeout(() => { s.out.disconnect(); s.steam.disconnect(); }, 500); }
      return;
    }
    if (!this.stall) {
      // The boiler's little whistle never quite stops
      const out = c.createGain(), steam = c.createGain(), src = c.createBufferSource(), f = c.createBiquadFilter();
      out.gain.value = 0; out.connect(this.to.music); steam.gain.value = 0; steam.connect(this.to.music);
      src.buffer = this.noise; src.loop = true; f.type = 'bandpass'; f.frequency.value = 2350; f.Q.value = 38; src.connect(f).connect(steam); src.start(); src.stop(now + 3600);
      this.stall = { out, steam, until: now + 0.25 };
    }
    this.stall.out.gain.setTargetAtTime(1.25 * close, now, 0.15); this.stall.steam.gain.setTargetAtTime(0.05 * close, now, 0.3);
    if (now > this.stall.until - 0.2) this.stall.until = this.verse(this.stall.out, Math.max(now + 0.05, this.stall.until)) + 2.4;
  }
  /** One time through. Returns when it ends. */
  private verse(out: GainNode, from: number) {
    const c = this.ctx!, A = 294, note = (n: number) => A * 2 ** (n / 12), V: Record<string, [number, number]> = { a: [760, 1250], i: [320, 2250], o: [470, 880], e: [480, 1850] };
    // [vowel, semitones, seconds, breath before it]
    const SONG: [string, number, number, number?][] = [
      ['i', 5, 0.62], ['i', 5, 0.3], ['a', 7, 1.25], ['i', 7, 0.28], ['i', 5, 0.42], ['o', 5, 0.3], ['o', 2, 1.55],
      ['o', 0, 0.3, 0.55], ['i', 2, 0.3], ['o', 5, 1.5], ['a', 7, 0.34, 0.5], ['i', 7, 0.3], ['a', 5, 0.34], ['e', 2, 1.6],
    ];
    const o = c.createOscillator(), buzz = c.createOscillator(), env = c.createGain(), mix = c.createGain(), shake = c.createOscillator(), depth = c.createGain(), tin = c.createBiquadFilter(), thin = c.createBiquadFilter();
    o.type = 'sawtooth'; buzz.type = 'sawtooth'; buzz.detune.value = 8; shake.frequency.value = 5.3; depth.gain.value = 16; mix.gain.value = 1;
    shake.connect(depth); depth.connect(o.detune); depth.connect(buzz.detune);
    env.gain.value = 0; tin.type = 'highpass'; tin.frequency.value = 420; thin.type = 'peaking'; thin.frequency.value = 1700; thin.gain.value = 7; thin.Q.value = 1.1;
    o.connect(env); buzz.connect(env);
    const mouth = [0, 1].map((k) => { const f = c.createBiquadFilter(), g = c.createGain(); f.type = 'bandpass'; f.Q.value = k ? 9 : 6; g.gain.value = k ? 0.75 : 1; env.connect(f).connect(g).connect(mix); return f; });
    mix.connect(tin).connect(thin).connect(out);
    let t = from;
    for (const [v, n, long, breath = 0] of SONG) {
      t += breath;
      const f = note(n);
      for (const w of [o, buzz]) { w.frequency.setTargetAtTime(f, t, long > 1 ? 0.075 : 0.035); if (long > 1) w.frequency.setTargetAtTime(f * 0.972, t + long - 0.22, 0.09); } // each long note sags at the end
      mouth.forEach((m, k) => m.frequency.setTargetAtTime(V[v][k], t, 0.03));
      env.gain.setTargetAtTime(0.36, t, breath ? 0.05 : 0.02); env.gain.setTargetAtTime(long > 1 ? 0 : 0.2, t + long - (long > 1 ? 0.12 : 0.05), 0.04);
      t += long;
    }
    for (const w of [o, buzz, shake]) { w.start(from); w.stop(t + 0.4); }
    return t;
  }

  /** A wheel going into something soft. */
  squelch(hard: number) { this.burst(420, 0.28, 0.2 * hard, 'bandpass'); this.burst(150, 0.34, 0.26 * hard); setTimeout(() => this.burst(560, 0.16, 0.1 * hard, 'bandpass'), 130); }
  /** Water on tin. */
  hose(seconds: number) { this.burst(2600, seconds, 0.1, 'bandpass'); this.burst(900, seconds, 0.07); }
  /** A piece of the load letting go and sliding down the steel. */
  slump(near: number) { if (near <= 0) return; this.burst(900, 0.75, 0.2 * near, 'bandpass'); this.burst(300, 0.95, 0.26 * near); }

  private ram: { out: GainNode; pump: OscillatorNode; whine: OscillatorNode } | null = null;
  /** The pump that lifts the bed: a groan that climbs as it takes the weight. `hard` is 0 for off. */
  setRam(hard: number, up: number) {
    if (!this.ctx || (!hard && !this.ram)) return;
    const c = this.ctx, now = c.currentTime;
    if (!hard) { const r = this.ram!; this.ram = null; r.out.gain.setTargetAtTime(0, now, 0.05); for (const o of [r.pump, r.whine]) o.stop(now + 0.4); setTimeout(() => r.out.disconnect(), 600); return; }
    if (!this.ram) {
      const out = c.createGain(), pump = c.createOscillator(), whine = c.createOscillator(), low = c.createBiquadFilter(), thin = c.createGain();
      out.gain.value = 0; out.connect(this.to.truck); low.type = 'lowpass'; low.frequency.value = 620; low.connect(out); thin.gain.value = 0.16; thin.connect(low);
      pump.type = 'sawtooth'; whine.type = 'triangle'; pump.connect(low); whine.connect(thin); pump.start(); whine.start();
      this.ram = { out, pump, whine };
    }
    this.ram.out.gain.setTargetAtTime(0.075 * hard, now, 0.08); this.ram.pump.frequency.setTargetAtTime(62 + up * 16, now, 0.1); this.ram.whine.frequency.setTargetAtTime(410 + up * 130, now, 0.1);
  }

  setHorn(on: boolean) {
    if (!this.ctx || on === !!this.horn) return;
    if (!on) {
      const h = this.horn!;
      h.gain.setTargetAtTime(0, this.ctx.currentTime, 0.02);
      setTimeout(() => h.disconnect(), 200);
      this.horn = null;
      return;
    }
    const g = (this.horn = this.ctx.createGain());
    g.gain.value = 0.1;
    g.connect(this.to.truck);
    for (const f of [430, 518]) { const o = this.ctx.createOscillator(); o.type = 'square'; o.frequency.value = f; o.connect(g); o.start(); o.stop(this.ctx.currentTime + 6); }
  }
}
