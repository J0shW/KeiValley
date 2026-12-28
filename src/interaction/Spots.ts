import { Vector3 } from 'three';

/** Something in the world E can do: a door, a counter, a bed of tomatoes. */
export interface Spot {
  x: number; z: number;
  /** Floor height, for telling apart things stacked above one another. */
  y?: number;
  /** How close you need to be. */
  r: number;
  /** What E would do right now, or null for nothing. */
  prompt(): string | null;
  use(): void;
  /** Everything is ready for it, so it comes before picking things up. */
  keen?(): boolean;
  /** Next to where somebody sits, so it wins over talking to them unless you're facing them squarely. */
  seat?: boolean;
  /** Can wait: anything else within reach comes first. */
  shy?: boolean;
  /** What R would do here, if anything. */
  alt?(): void;
}

/** Systems add their spots here; the interaction code neither knows nor cares what they are. */
export class Spots {
  private all = new Set<Spot>();
  add<T extends Spot>(s: T) { this.all.add(s); return s; }
  remove(s: Spot) { this.all.delete(s); }

  /** Closest usable spot the player is more or less facing. */
  nearest(at: Vector3, facing: Vector3): { spot: Spot; prompt: string; dist: number } | null {
    let best: { spot: Spot; prompt: string; dist: number } | null = null, score = Infinity;
    for (const spot of this.all) {
      const dx = spot.x - at.x, dz = spot.z - at.z, dist = Math.hypot(dx, dz);
      if (dist > spot.r || (spot.y !== undefined && Math.abs(spot.y - at.y) > 1.6)) continue;
      const ahead = dist < 0.4 ? 1 : (dx * facing.x + dz * facing.z) / dist;
      if (ahead < -0.1) continue;
      const s = dist - ahead * 0.8 - (spot.keen?.() ? 2 : 0) + (spot.shy ? 1.2 : 0);
      if (s >= score) continue;
      const prompt = spot.prompt();
      if (prompt) { best = { spot, prompt, dist }; score = s; }
    }
    return best;
  }
}
