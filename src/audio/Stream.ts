import type { MPEGDecoder } from 'mpg123-decoder';

/** `barred`: the station won't be read this way, or isn't mp3. `lost`: it stopped. */
export type Word = 'on' | 'waiting' | 'barred' | 'lost';

/** Seconds in hand before it starts, and the most it runs ahead. */
const START = 1.5, AHEAD = 25;

/**
 * A station fetched and decoded by the game itself, for iPhones: they don't let a page turn an
 * ordinary stream down, but this comes out of the game's own mixer like any other sound.
 */
export class Stream {
  private stopper = new AbortController();
  private out: GainNode;
  private decoder: MPEGDecoder | null = null;
  private playing = new Set<AudioBufferSourceNode>();
  /** Samples decoded but not yet handed over. */
  private hand: Float32Array[][] = [];
  private held = 0;
  /** The sample the next piece starts on, counting from when the page's sound did. */
  private next = 0;
  private started = false;
  /** Where the reading of the old rate had got to, and its last three samples a side. */
  private phase = 0;
  private tail: Float32Array[] = [];
  private rate = 0;
  private done = false;

  constructor(private ctx: AudioContext, url: string, private say: (w: Word) => void) {
    this.out = ctx.createGain(); this.out.gain.value = 0; this.out.connect(ctx.destination);
    void this.run(url);
  }
  private loud = 0;
  set level(v: number) { if (v === this.loud) return; this.loud = v; this.out.gain.setTargetAtTime(v, this.ctx.currentTime, 0.04); }

  stop() {
    if (this.done) return;
    this.done = true; this.stopper.abort();
    for (const p of this.playing) { p.onended = null; p.stop(); p.disconnect(); }
    this.playing.clear(); this.out.disconnect(); this.hand = [];
    this.decoder?.free(); this.decoder = null;
  }
  private end(w: Word) { if (this.done) return; this.stop(); this.say(w); }

  private async run(url: string) {
    let body: ReadableStreamDefaultReader<Uint8Array>;
    try {
      const got = await fetch(url, { signal: this.stopper.signal, credentials: 'omit', cache: 'no-store' });
      if (!got.ok || !got.body) return this.end('lost');
      if (!/mpeg|mp3/i.test(got.headers.get('content-type') ?? '')) return this.end('barred');
      body = got.body.getReader();
    } catch { return this.end('barred'); }
    try {
      const { MPEGDecoder } = await import('mpg123-decoder'), decoder = new MPEGDecoder({ enableGapless: false });
      await decoder.ready;
      if (this.done) { decoder.free(); return; }
      this.decoder = decoder;
      let barren = 0;
      for (;;) {
        const { value, done } = await body.read();
        if (this.done) return;
        if (done) return this.end('lost');
        const d = decoder.decode(value);
        if (d.samplesDecoded) { barren = 0; this.take(d.channelData, d.samplesDecoded, d.sampleRate); } else if ((barren += value.length) > 200000) return this.end('barred');
        while (!this.done && this.next / this.ctx.sampleRate - this.ctx.currentTime > AHEAD) await new Promise((r) => setTimeout(r, 1000));
      }
    } catch { this.end('lost'); }
  }

  /** To the page's own rate, carrying on from the last piece exactly, so the joins can't be heard. */
  private take(sides: Float32Array[], n: number, rate: number) {
    if (rate !== this.rate) { this.rate = rate; this.phase = 0; this.tail = []; }
    const step = rate / this.ctx.sampleRate, two = [sides[0], sides[1] ?? sides[0]], out: Float32Array[] = [];
    let end = this.phase;
    two.forEach((side, k) => {
      const all = new Float32Array(3 + n); if (this.tail[k]) all.set(this.tail[k]); all.set(side.subarray(0, n), 3);
      // Each new sample lies between i+1 and i+2, and needs i to i+3
      const count = Math.max(0, Math.ceil((n - this.phase) / step)), o = new Float32Array(count);
      for (let j = 0; j < count; j++) {
        const at = this.phase + j * step, i = Math.floor(at), t = at - i, a = all[i], b = all[i + 1], c = all[i + 2], d = all[i + 3];
        o[j] = b + 0.5 * t * (c - a + t * (2 * a - 5 * b + 4 * c - d + t * (3 * (b - c) + d - a)));
      }
      end = this.phase + count * step; this.tail[k] = all.slice(n); out.push(o);
    });
    this.phase = Math.max(0, end - n);
    this.hand.push(out); this.held += out[0].length;
    const now = this.ctx.currentTime * this.ctx.sampleRate;
    if (this.started && this.next < now) { this.started = false; this.say('waiting'); }
    if (!this.started) {
      if (this.held < START * this.ctx.sampleRate) return;
      this.started = true; this.next = Math.ceil(now + 0.1 * this.ctx.sampleRate); this.say('on');
      if (this.done) return;
    } else if (this.held < 0.25 * this.ctx.sampleRate) return;
    const { ctx } = this, piece = ctx.createBuffer(2, this.held, ctx.sampleRate), src = ctx.createBufferSource();
    let at = 0;
    for (const h of this.hand) { h.forEach((s, k) => piece.copyToChannel(s as Float32Array<ArrayBuffer>, k, at)); at += h[0].length; }
    src.buffer = piece; src.connect(this.out); src.start(this.next / ctx.sampleRate);
    this.playing.add(src); src.onended = () => { this.playing.delete(src); src.disconnect(); };
    this.next += this.held; this.hand = []; this.held = 0;
  }
}
