import { CatmullRomCurve3, Vector3 } from 'three';
import type { RoadDef, XZ } from './layout';

/** A road centreline resampled at roughly one-metre intervals. */
export class Road {
  readonly pts: Vector3[];
  readonly step: number;
  readonly length: number;
  readonly half: number;

  constructor(readonly def: RoadDef, points: XZ[] = def.points) {
    const curve = new CatmullRomCurve3(points.map(([x, z]) => new Vector3(x, 0, z)), def.closed, 'centripetal');
    curve.arcLengthDivisions = 1200;
    this.length = curve.getLength();
    const n = Math.round(this.length);
    this.step = this.length / n;
    this.pts = curve.getSpacedPoints(n);
    if (def.closed) this.pts.pop();
    this.half = def.width / 2;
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
  nearest(x: number, z: number) {
    let best = 0, bd = Infinity;
    this.pts.forEach((p, i) => {
      const d = (p.x - x) ** 2 + (p.z - z) ** 2;
      if (d < bd) { bd = d; best = i; }
    });
    return { i: best, dist: Math.sqrt(bd), p: this.pts[best] };
  }
}
