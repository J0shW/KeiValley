import { DataTexture, LinearFilter, RedFormat, RepeatWrapping, Vector3, Vector4 } from 'three';
import { year } from './Season';

/** Texels along each side, and how many metres each covers. */
const N = 512, TEXEL = 0.2, SPAN = N * TEXEL;

/**
 * Where the snow or the mud has been driven over, walked on or ploughed. A square of it goes round with you, wrapped, so
 * nothing is ever copied: what falls off one edge is wiped and used again on the other.
 */
class Tracks {
  private data = new Uint8Array(N * N);
  readonly map = new DataTexture(this.data, N, N, RedFormat);
  readonly uniforms = { uTracks: { value: this.map }, uTracksAt: { value: new Vector4(0, 0, SPAN, 0) } };
  private cx = Infinity; private cz = Infinity;
  private dirty = false; private since = 0; private fresh = 0;
  /** Somebody may want to draw older marks back in when the square moves. */
  onMove: () => void = () => {};

  constructor() {
    this.map.wrapS = this.map.wrapT = RepeatWrapping; this.map.magFilter = this.map.minFilter = LinearFilter;
    this.map.unpackAlignment = 1; this.map.needsUpdate = true;
  }

  /** Is there any snow or mud to mark? */
  get live() { return year.uSnow.value > 0.02 || year.uCold.value > 0.3 || year.uMud.value > 0.04; }

  /** Press a round mark, `deep` of 1 going right through to the ground. */
  press(x: number, z: number, r: number, deep: number) {
    if (Math.abs(x - this.cx) > SPAN / 2 - r - 1 || Math.abs(z - this.cz) > SPAN / 2 - r - 1) return;
    const gx = x / TEXEL, gz = z / TEXEL, q = r / TEXEL, most = deep * 255;
    for (let j = Math.floor(gz - q); j <= gz + q + 1; j++) for (let i = Math.floor(gx - q); i <= gx + q + 1; i++) {
      const d = Math.hypot(i + 0.5 - gx, j + 0.5 - gz) - q; if (d > 0.5) continue;
      const k = (((j % N) + N) % N) * N + (((i % N) + N) % N), v = most * Math.min(1, 0.5 - d);
      if (this.data[k] < v) { this.data[k] = v; this.dirty = true; }
    }
  }
  /** How far down it's been pressed at a spot, 0 to 1. */
  at(x: number, z: number) {
    if (Math.abs(x - this.cx) > SPAN / 2 - 1 || Math.abs(z - this.cz) > SPAN / 2 - 1) return 0;
    const i = Math.floor(x / TEXEL), j = Math.floor(z / TEXEL);
    return this.data[(((j % N) + N) % N) * N + (((i % N) + N) % N)] / 255;
  }
  /** From one place to another, without gaps. */
  drag(ax: number, az: number, bx: number, bz: number, r: number, deep: number) {
    const far = Math.hypot(bx - ax, bz - az), n = Math.min(60, Math.ceil(far / Math.max(0.1, r * 0.8)));
    if (far > 8) return;
    for (let i = 1; i <= n; i++) this.press(ax + ((bx - ax) * i) / n, az + ((bz - az) * i) / n, r, deep);
  }
  clear() { this.data.fill(0); this.dirty = true; }

  /** `falling` is how hard it's snowing, which fills things in again. */
  update(dt: number, eye: Vector3, falling: number) {
    const x = Math.round(eye.x / 8) * 8, z = Math.round(eye.z / 8) * 8;
    if (x !== this.cx || z !== this.cz) {
      const lo = (c: number) => Math.round((c - SPAN / 2) / TEXEL), wrap = (i: number) => ((i % N) + N) % N;
      if (Math.abs(x - this.cx) >= SPAN || Math.abs(z - this.cz) >= SPAN || !Number.isFinite(this.cx)) this.data.fill(0);
      else {
        const dx = Math.round((x - this.cx) / TEXEL), dz = Math.round((z - this.cz) / TEXEL);
        for (let i = 0; i < Math.abs(dx); i++) { const c = wrap(dx > 0 ? lo(this.cx) + i : lo(this.cx) + N - 1 - i); for (let j = 0; j < N; j++) this.data[j * N + c] = 0; }
        for (let i = 0; i < Math.abs(dz); i++) { const r = wrap(dz > 0 ? lo(this.cz) + i : lo(this.cz) + N - 1 - i); this.data.fill(0, r * N, r * N + N); }
      }
      this.cx = x; this.cz = z; this.dirty = true;
      this.uniforms.uTracksAt.value.set(x, z, SPAN, 0);
      this.onMove();
    }
    if (falling > 0.05 && (this.fresh += dt * falling) > 0.9) { this.fresh = 0; for (let i = 0; i < this.data.length; i++) if (this.data[i]) this.data[i] = Math.max(0, this.data[i] - 2); this.dirty = true; }
    if ((this.since += dt) > 0.07 && this.dirty) { this.since = 0; this.dirty = false; this.map.needsUpdate = true; }
  }
}
export const tracks = new Tracks();
/** How much a spot has been pressed, 0 to 1. Nothing beyond the square. */
export const TRACKS_GLSL = `uniform sampler2D uTracks; uniform vec4 uTracksAt;
  float pressed(vec2 p) { vec2 d = abs(p - uTracksAt.xy) / uTracksAt.z; float in_ = 1.0 - smoothstep(0.42, 0.48, max(d.x, d.y)); return in_ > 0.0 ? texture2D(uTracks, p / uTracksAt.z).r * in_ : 0.0; }`;
