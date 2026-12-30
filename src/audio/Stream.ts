import type { MPEGDecoder } from 'mpg123-decoder';

/** `barred`: the station won't be read this way, or isn't mp3. `lost`: it stopped. */
export type Word = 'on' | 'waiting' | 'barred' | 'lost';

/** Seconds in hand before it starts, and the most it runs ahead. */
const START = 1.5, AHEAD = 25;
/** Bytes enough to know a place in a song by. */
const MATCH = 2048;
const join = (parts: Uint8Array[]) => { const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0)); let at = 0; for (const p of parts) { out.set(p, at); at += p.length; } return out; };
function find(all: Uint8Array, bit: Uint8Array) {
  if (bit.length < MATCH) return -1;
  for (let i = all.indexOf(bit[0]); i >= 0 && i + bit.length <= all.length; i = all.indexOf(bit[0], i + 1)) { let k = 1; while (k < bit.length && all[i + k] === bit[k]) k++; if (k === bit.length) return i; }
  return -1;
}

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
  private ear: AnalyserNode | null = null;

  /** `turn`: ring again this often, in seconds, if whoever is passing it on won't stay on the line. */
  constructor(private ctx: AudioContext, url: string, private say: (w: Word) => void, private turn = 0) {
    this.out = ctx.createGain(); this.out.gain.value = 0; this.out.connect(ctx.destination);
    void this.run(url);
  }
  private loud = 0;
  set level(v: number) { if (v === this.loud) return; this.loud = v; this.out.gain.setTargetAtTime(v, this.ctx.currentTime, 0.04); }

  /** For finding faults: how loud it really is as it leaves, and how much is waiting. */
  measure() {
    if (!this.ear) { this.ear = this.ctx.createAnalyser(); this.out.connect(this.ear); }
    const d = new Float32Array(this.ear.fftSize); this.ear.getFloatTimeDomainData(d);
    const db = 10 * Math.log10(d.reduce((n, v) => n + v * v, 0) / d.length + 1e-12);
    return { db: Math.round(db), gain: this.out.gain.value, ahead: this.next / this.ctx.sampleRate - this.ctx.currentTime };
  }

  stop() {
    if (this.done) return;
    this.done = true; this.stopper.abort();
    for (const p of this.playing) { p.onended = null; p.stop(); p.disconnect(); }
    this.playing.clear(); this.out.disconnect(); this.hand = [];
    this.decoder?.free(); this.decoder = null;
  }
  private end(w: Word) { if (this.done) return; this.stop(); this.say(w); }

  private async open(url: string) {
    const stop = new AbortController(); this.stopper.signal.addEventListener('abort', () => stop.abort());
    const got = await fetch(url, { signal: stop.signal, credentials: 'omit', cache: 'no-store' });
    return { got, body: got.body?.getReader(), stop, born: performance.now() };
  }

  private async run(url: string) {
    let line: Awaited<ReturnType<Stream['open']>>;
    try {
      line = await this.open(url);
      if (line.got.status === 415) return this.end('barred');
      if (!line.got.ok || !line.body) return this.end(this.turn ? 'barred' : 'lost');
      if (!/mpeg|mp3/i.test(line.got.headers.get('content-type') ?? '')) return this.end('barred');
    } catch { return this.end('barred'); }
    try {
      const { MPEGDecoder } = await import('mpg123-decoder'), decoder = new MPEGDecoder({ enableGapless: false });
      await decoder.ready;
      if (this.done) { decoder.free(); return; }
      this.decoder = decoder;
      let barren = 0, coming: ReturnType<Stream['open']> | null = null, fresh: typeof line | null = null, last = new Uint8Array(0);
      const play = (bytes: Uint8Array) => {
        if (!bytes.length) return;
        last = bytes.length >= MATCH ? bytes.slice(-MATCH) : join([last, bytes]).slice(-MATCH);
        const d = decoder.decode(bytes);
        if (d.samplesDecoded) { barren = 0; this.take(d.channelData, d.samplesDecoded, d.sampleRate); } else barren += bytes.length;
      };
      for (;;) {
        // The relay hangs up every few minutes, so ring again before it does
        if (this.turn && !coming && performance.now() - line.born > this.turn * 1000) { coming = this.open(url); coming.then((l) => { if (l.got.ok && l.body) fresh = l; else { coming = null; line.born += 15000; } }, () => { coming = null; line.born += 15000; }); }
        let got = fresh ? null : await line.body!.read().catch(() => ({ value: undefined, done: true }));
        if (this.done) return;
        if (got?.done && !fresh) {
          if (!this.turn) return this.end('lost');
          const l = await (coming ?? this.open(url)); if (!l.got.ok || !l.body) return this.end('lost');
          fresh = l;
        }
        if (fresh) {
          line.stop.abort(); line = fresh; fresh = null; coming = null; got = null;
          play(await this.splice(line.body!, last)); if (this.done) return;
        }
        if (got?.value) play(got.value);
        if (barren > 200000) return this.end('barred');
        while (!this.done && this.next / this.ctx.sampleRate - this.ctx.currentTime > AHEAD) await new Promise((r) => setTimeout(r, 1000));
      }
    } catch { this.end('lost'); }
  }
  /** A new call starts a few seconds back. Finds where the old one had got to, and carries on from there. */
  private async splice(body: ReadableStreamDefaultReader<Uint8Array>, last: Uint8Array) {
    let all = new Uint8Array(0); const by = performance.now() + 2500;
    while (all.length < 400000 && performance.now() < by) {
      const { value, done } = await body.read();
      if (done) break;
      all = join([all, value]);
      const at = find(all, last); if (at >= 0) return all.slice(at + last.length);
    }
    return all;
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
