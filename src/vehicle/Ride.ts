import { Vector3 } from 'three';
import { clamp, damp } from '../core/math';
import type { Truck } from './Truck';

/** What it's like in the back: how hard the road is throwing things about, smoothed over a tenth of a second or so. */
export class Ride {
  /** In the world, m/s². */
  readonly pull = new Vector3();
  private last = new Vector3();
  constructor(private truck: Truck) {}
  settle() { const v = this.truck.body.linvel(); this.last.set(v.x, v.y, v.z); this.pull.set(0, 0, 0); }
  /** Every physics step. */
  step(dt: number) {
    const v = this.truck.body.linvel(), { pull, last } = this, k = damp(9, dt);
    for (const c of ['x', 'y', 'z'] as const) { pull[c] += (clamp((v[c] - last[c]) / dt, -60, 60) - pull[c]) * k; last[c] = v[c]; }
  }
  /** How far past `easy` it has got, in corners, under braking and over bumps. */
  over(easy: number) { return Math.max(0, Math.hypot(this.pull.x, this.pull.z) - easy) + Math.max(0, Math.abs(this.pull.y) - easy) * 0.8; }
}
