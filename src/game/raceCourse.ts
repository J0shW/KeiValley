import { clamp } from '../core/math';
import type { Road } from '../world/Road';
import type { Terrain } from '../world/Terrain';

/** Where the line is painted: Minato's main street, in front of the quay. */
const LINE = { x: 80, z: 121 };
/** Closed to everybody else while it's on. */
export const SHUT = ['coast', 'north', 'mountain'] as const;
export interface Turn { s: number; /** −1 for a left, 1 for a right. */ way: 1 | -1 }
interface Spot { x: number; y: number; z: number; yaw: number }

/**
 * One lap of the island by the dirt roads: out of Minato past the school, round by Whale Point and the North Cove,
 * back over Cedar Pass and in along the main street. A point about every metre, and it joins up with itself.
 */
export class Course {
  readonly length: number;
  private n: number;
  private x: number[] = []; private y: number[] = []; private z: number[] = [];
  /** Half the width of the road, whether it's surfaced, how sharply it bends (left is negative, per metre), and how steep it is. */
  readonly half: number[] = []; readonly paved: boolean[] = []; readonly bend: number[] = []; readonly grade: number[] = [];
  /** The ones somebody might miss. */
  readonly turns: Turn[] = [];

  constructor(terrain: Terrain) {
    const coast = terrain.road('coast'), north = terrain.road('north'), mountain = terrain.road('mountain'), end = (r: Road, i: number, on: Road) => on.nearest(r.at(i).x, r.at(i).z).i;
    let raw: { x: number; y: number; z: number; half: number; paved: boolean }[] = [];
    const run = (r: Road, a: number, b: number) => { const d = Math.sign(b - a); for (let i = a; i !== b; i += d) { const p = r.at(i); raw.push({ x: p.x, y: p.y, z: p.z, half: r.half, paved: r.paved(i) }); } };
    const line = coast.nearest(LINE.x, LINE.z).i;
    run(coast, line, end(north, north.count - 1, coast)); run(north, north.count - 1, 0); run(mountain, mountain.count - 1, 0); run(coast, end(mountain, 0, coast), line);
    // Round off the corners where one road meets another, as anyone driving it would
    for (let k = 0; k < 2; k++) { const was = raw, n = was.length; raw = was.map((p, i) => { let x = 0, z = 0; for (let j = -4; j <= 4; j++) { const q = was[(i + j + n) % n]; x += q.x; z += q.z; } return { ...p, x: x / 9, z: z / 9 }; }); }
    // Then a metre apart again
    const n = raw.length, far = [0]; for (let i = 0; i < n; i++) { const a = raw[i], b = raw[(i + 1) % n]; far.push(far[i] + Math.hypot(b.x - a.x, b.z - a.z)); }
    this.length = far[n]; this.n = Math.round(this.length);
    for (let k = 0, i = 0; k < this.n; k++) {
      const s = (k * this.length) / this.n; while (far[i + 1] <= s) i++;
      const a = raw[i], b = raw[(i + 1) % n], t = (s - far[i]) / (far[i + 1] - far[i] || 1), x = a.x + (b.x - a.x) * t, z = a.z + (b.z - a.z) * t;
      this.x.push(x); this.z.push(z); this.y.push(terrain.groundAt(x, z, a.y + 0.8)); this.half.push(Math.min(a.half, b.half)); this.paved.push(a.paved);
    }
    const turn = (i: number, w: number) => { const d = this.heading(i + w) - this.heading(i - w); return Math.atan2(Math.sin(d), Math.cos(d)); };
    for (let i = 0; i < this.n; i++) { this.bend.push(-turn(i, 4) / 8); this.grade.push((this.y[this.i(i + 6)] - this.y[this.i(i - 6)]) / 12); }
    // Anything that turns through more than a third of a right angle in a short way, taken at its sharpest
    for (let i = 0; i < this.n; i++) {
      const a = Math.abs(turn(i, 12)); if (a < 0.62) continue;
      let top = true; for (let j = -28; j <= 28; j++) { const b = Math.abs(turn(i + j, 12)); if (b > a || (b === a && j < 0)) top = false; }
      if (top) this.turns.push({ s: i, way: turn(i, 12) > 0 ? -1 : 1 });
    }
  }
  private i(k: number) { return ((k % this.n) + this.n) % this.n; }
  private heading(i: number) { const a = this.i(i - 1), b = this.i(i + 1); return Math.atan2(this.x[b] - this.x[a], this.z[b] - this.z[a]); }
  /** The sample at a distance round from the line. Before it is negative, and more than one lap is fine. */
  at(s: number) { return this.i(Math.floor((s / this.length) * this.n)); }
  /** A place `off` metres to the right of the middle. */
  spot(s: number, off = 0, out: Spot = { x: 0, y: 0, z: 0, yaw: 0 }) {
    const k = (s / this.length) * this.n, f = k - Math.floor(k), a = this.i(Math.floor(k)), b = this.i(a + 1), h0 = this.heading(a), h1 = this.heading(b), yaw = h0 + Math.atan2(Math.sin(h1 - h0), Math.cos(h1 - h0)) * f;
    out.x = this.x[a] + (this.x[b] - this.x[a]) * f - Math.cos(yaw) * off; out.z = this.z[a] + (this.z[b] - this.z[a]) * f + Math.sin(yaw) * off; out.y = this.y[a] + (this.y[b] - this.y[a]) * f; out.yaw = yaw; return out;
  }
  /** How far round somebody has got, looking only near where they were last, and how far to the right of the middle. */
  find(x: number, z: number, from: number, back: number, on: number) {
    let best = 1e9, s = from; for (let d = -back; d <= on; d += 1) { const i = this.at(from + d), q = Math.hypot(this.x[i] - x, this.z[i] - z); if (q < best) { best = q; s = from + d; } }
    const p = this.spot(s), dx = x - p.x, dz = z - p.z;
    return { s: s + clamp(dx * Math.sin(p.yaw) + dz * Math.cos(p.yaw), -1, 1), off: -dx * Math.cos(p.yaw) + dz * Math.sin(p.yaw), away: best, yaw: p.yaw };
  }
}
