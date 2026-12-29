import { CatmullRomCurve3, Vector3 } from 'three';
import type { RoadDef, XZ } from './layout';

/** Samples to a block, for finding the nearest one without looking at them all. */
const BLOCK = 32;

/** A road centreline resampled at roughly one-metre intervals. */
export class Road {
  readonly pts: Vector3[];
  readonly step: number;
  readonly length: number;
  readonly half: number;
  /** For a flight of steps: the sample where the first one is, at the edge of whatever they climb from. */
  foot = 0;
  /** A circle round each block of samples: x, z, radius. */
  private blocks: Float64Array;

  constructor(readonly def: RoadDef, points: XZ[] = def.points) {
    const curve = new CatmullRomCurve3(points.map(([x, z]) => new Vector3(x, 0, z)), def.closed, 'centripetal');
    const rough = points.reduce((n, p, i) => n + (i ? Math.hypot(p[0] - points[i - 1][0], p[1] - points[i - 1][1]) : 0), 0);
    curve.arcLengthDivisions = Math.max(1200, Math.round(rough * 0.8));
    this.length = curve.getLength();
    const n = Math.round(this.length);
    this.step = this.length / n;
    this.pts = curve.getSpacedPoints(n);
    if (def.closed) this.pts.pop();
    this.half = def.width / 2;
    this.blocks = new Float64Array(Math.ceil(this.pts.length / BLOCK) * 3);
    for (let b = 0; b * BLOCK < this.pts.length; b++) {
      const run = this.pts.slice(b * BLOCK, (b + 1) * BLOCK), mid = run[run.length >> 1];
      this.blocks.set([mid.x, mid.z, Math.max(...run.map((p) => Math.hypot(p.x - mid.x, p.z - mid.z)))], b * 3);
    }
  }

  private made: [number, number] | null = null;
  /** Is there tarmac here? */
  paved(i: number) {
    const t = this.def.tarmac;
    if (this.def.kind !== 'paved' || !t) return this.def.kind === 'paved';
    const [a, b] = (this.made ??= [this.nearest(...t.from).i, this.nearest(...t.to).i]), n = this.count, k = ((i % n) + n) % n;
    return a <= b ? k >= a && k <= b : k >= a || k <= b;
  }

  /** Sample numbers for a stretch between two places. On a loop it's the short way round, so they may run past either end. */
  between(from: XZ, to: XZ): [number, number] {
    const a = this.nearest(...from).i, b = this.nearest(...to).i, n = this.count;
    return !this.def.closed || Math.abs(b - a) <= n / 2 ? [a, b] : b > a ? [a + n, b] : [a, b + n];
  }

  get count() { return this.pts.length; }

  at(i: number) {
    const n = this.count;
    return this.pts[this.def.closed ? ((i % n) + n) % n : Math.min(n - 1, Math.max(0, i))];
  }
  /** Unit horizontal direction of travel. */
  dir(i: number, out = new Vector3()) {
    return out.subVectors(this.at(i + 1), this.at(i - 1)).setY(0).normalize();
  }
  /** Point `offset` metres to the right of travel (negative = left). */
  side(i: number, offset: number, out = new Vector3()) {
    const d = this.dir(i);
    const p = this.at(i);
    return out.set(p.x - d.z * offset, p.y, p.z + d.x * offset);
  }
  /** The closest sample no more than `reach` away, or null. */
  within(x: number, z: number, reach: number) {
    let best = -1, bd = reach === Infinity ? Infinity : reach * reach, far = reach;
    const B = this.blocks, P = this.pts;
    for (let b = 0, k = 0; k < B.length; b++, k += 3) {
      const gap = far + B[k + 2], dx = x - B[k], dz = z - B[k + 1];
      if (dx * dx + dz * dz > gap * gap) continue;
      for (let i = b * BLOCK, end = Math.min(P.length, i + BLOCK); i < end; i++) {
        const p = P[i], d = (p.x - x) ** 2 + (p.z - z) ** 2;
        if (d < bd) { bd = d; best = i; far = Math.sqrt(d); }
      }
    }
    return best < 0 ? null : { i: best, dist: Math.sqrt(bd), p: P[best] };
  }
  nearest(x: number, z: number) { return this.within(x, z, Infinity)!; }
}
