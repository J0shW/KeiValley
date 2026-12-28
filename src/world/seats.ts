import type { Vector3 } from 'three';

/** Something to sit on: the middle of the top of it, which way you'd face, how wide it is, and whether you can get on from behind. */
export interface Seat { at: Vector3; yaw: number; wide: number; open?: boolean }
/** A place on one of them for one person. */
export interface Place { x: number; y: number; z: number; yaw: number }

const REACH = 1.55, ELBOWS = 0.52;

/** Every seat that's been built near enough to sit on. Whoever builds one says so (`Kit.seat`), and it can be sat on. */
class Seating {
  private all = new Set<Seat>();
  add(some: Seat[]) { for (const s of some) this.all.add(s); }
  remove(some: Seat[]) { for (const s of some) this.all.delete(s); }

  /** The place that somebody standing at `p` would sit down on, leaving room for whoever is there already. */
  near(p: Vector3, others: () => Iterable<{ x: number; z: number }>): Place | null {
    let best: Place | null = null, least = REACH;
    for (const s of this.all) {
      const dx = p.x - s.at.x, dz = p.z - s.at.z, half = Math.max(0, s.wide / 2 - 0.3);
      if (Math.abs(dx) > REACH + half || Math.abs(dz) > REACH + half || Math.abs(s.at.y - 0.45 - p.y) > 0.8) continue;
      const c = Math.cos(s.yaw), n = Math.sin(s.yaw);
      // Not over the back of a bench
      if (half && !s.open && dx * n + dz * c < -0.3) continue;
      const along = Math.max(-half, Math.min(half, dx * c - dz * n));
      for (const t of half ? [along, along - ELBOWS, along + ELBOWS, along - 2 * ELBOWS, along + 2 * ELBOWS] : [0]) {
        if (Math.abs(t) > half + 0.01) continue;
        const x = s.at.x + t * c, z = s.at.z - t * n, d = Math.hypot(p.x - x, p.z - z);
        if (d >= least) continue;
        let free = true;
        for (const o of others()) if (Math.hypot(o.x - x, o.z - z) < ELBOWS - 0.04) { free = false; break; }
        if (!free) continue;
        best = { x, y: s.at.y, z, yaw: s.yaw }; least = d;
        break;
      }
    }
    return best;
  }
}
export const seating = new Seating();
