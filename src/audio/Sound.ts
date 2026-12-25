import { clamp, damp, lerp } from '../core/math';

/** Everything you hear is synthesised: no audio files to load. M toggles mute. */
export class Sound {
  private ctx: AudioContext | null = null;
  private master!: GainNode;
  private noise!: AudioBuffer;
  private engine!: { gain: GainNode; oscs: OscillatorNode[]; filter: BiquadFilterNode; pulse: OscillatorNode };
  private road!: { gain: GainNode; filter: BiquadFilterNode };
  private sea!: GainNode;
  private cicada!: GainNode;
  private rpm = 0;
  private muted = false;
  private horn: GainNode | null = null;

  start() {
    if (this.ctx) { void this.ctx.resume(); return; }
    let ctx: AudioContext;
    try { ctx = new AudioContext(); } catch { return; }
    this.ctx = ctx;
    this.master = ctx.createGain();
    this.master.gain.value = 0.55;
    this.master.connect(ctx.destination);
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
    filter.connect(chop).connect(gain).connect(this.master);
    this.engine = { gain, oscs, filter, pulse };

    const loop = (type: BiquadFilterType, freq: number, q: number) => {
      const src = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
      src.buffer = this.noise; src.loop = true; f.type = type; f.frequency.value = freq; f.Q.value = q; g.gain.value = 0;
      src.connect(f).connect(g).connect(this.master); src.start();
      return { gain: g, filter: f };
    };
    this.road = loop('lowpass', 420, 0.6);
    const sea = loop('lowpass', 620, 0.4);
    const swell = ctx.createOscillator(), sd = ctx.createGain();
    const seaOut = ctx.createGain(); // slow breathing of the waves
    swell.frequency.value = 0.12; sd.gain.value = 0.35; seaOut.gain.value = 0.65;
    sea.gain.disconnect(); sea.gain.connect(seaOut).connect(this.master); swell.connect(sd).connect(seaOut.gain); swell.start();
    this.sea = sea.gain;
    const cic = loop('bandpass', 5200, 9), trem = ctx.createOscillator(), td = ctx.createGain(), cOut = ctx.createGain();
    trem.type = 'triangle'; trem.frequency.value = 23; td.gain.value = 0.5; cOut.gain.value = 0.5;
    cic.gain.disconnect(); cic.gain.connect(cOut).connect(this.master); trem.connect(td).connect(cOut.gain); trem.start();
    this.cicada = cic.gain;
  }

  toggleMute() {
    this.muted = !this.muted;
    if (this.ctx) this.master.gain.setTargetAtTime(this.muted ? 0 : 0.55, this.ctx.currentTime, 0.05);
  }

  update(dt: number, s: { driving: boolean; speed: number; throttle: number; rough: number; coast: number; altitude: number }) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime, v = Math.abs(s.speed);
    // Four imaginary gears
    const gear = v < 4 ? v / 4 : v < 8 ? 0.45 + (v - 4) / 7.3 : v < 12.5 ? 0.5 + (v - 8) / 9 : 0.55 + (v - 12.5) / 11;
    this.rpm = lerp(this.rpm, s.driving ? 0.16 + gear * 0.72 + Math.abs(s.throttle) * 0.1 : 0, damp(7, dt));
    const f = 26 + this.rpm * 78;
    this.engine.oscs.forEach((o, i) => o.frequency.setTargetAtTime(f * [1, 2, 0.5][i], t, 0.03));
    this.engine.pulse.frequency.setTargetAtTime(f * 0.5, t, 0.03);
    this.engine.filter.frequency.setTargetAtTime(210 + this.rpm * 720 + Math.abs(s.throttle) * 260, t, 0.05);
    this.engine.gain.gain.setTargetAtTime(s.driving ? 0.15 + Math.abs(s.throttle) * 0.07 : 0, t, 0.12);
    this.road.gain.gain.setTargetAtTime(clamp(v / 17, 0, 1) * (0.09 + s.rough * 9), t, 0.1);
    this.road.filter.frequency.setTargetAtTime(300 + v * 28 + s.rough * 26000, t, 0.1);
    this.sea.gain.setTargetAtTime(0.2 * clamp(1 - s.coast / 85, 0.04, 1), t, 0.6);
    this.cicada.gain.setTargetAtTime(0.085 * clamp((s.coast - 25) / 60, 0.12, 1) * (s.driving ? 0.6 : 1), t, 0.8);
  }

  private burst(freq: number, length: number, volume: number, type: BiquadFilterType = 'lowpass') {
    if (!this.ctx) return;
    const c = this.ctx, src = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(), t = c.currentTime;
    src.buffer = this.noise; f.type = type; f.frequency.value = freq;
    g.gain.setValueAtTime(volume, t); g.gain.exponentialRampToValueAtTime(0.0008, t + length);
    src.connect(f).connect(g).connect(this.master);
    src.start(t, Math.random() * 2, length + 0.05);
  }
  step(soft: boolean) { this.burst(soft ? 420 : 900, 0.09, soft ? 0.13 : 0.1); }
  thud(strength: number) {
    this.burst(260, 0.16, clamp(strength * 0.14, 0.05, 0.5));
    if (!this.ctx) return;
    const o = this.ctx.createOscillator(), g = this.ctx.createGain(), t = this.ctx.currentTime;
    o.frequency.setValueAtTime(150, t); o.frequency.exponentialRampToValueAtTime(60, t + 0.12);
    g.gain.setValueAtTime(clamp(strength * 0.09, 0.03, 0.3), t); g.gain.exponentialRampToValueAtTime(0.0008, t + 0.16);
    o.connect(g).connect(this.master); o.start(t); o.stop(t + 0.18);
  }
  door() { this.burst(520, 0.12, 0.3); setTimeout(() => this.thud(2.4), 320); }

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
    g.connect(this.master);
    for (const f of [430, 518]) { const o = this.ctx.createOscillator(); o.type = 'square'; o.frequency.value = f; o.connect(g); o.start(); o.stop(this.ctx.currentTime + 6); }
  }
}
