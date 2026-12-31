import type { Paths } from '../people/Paths';
import type { XZ } from '../world/layout';

interface At { x: number; z: number }
/** Straight there is good enough inside `NEAR`. Further from the line than `LOST` is another way altogether. */
const NEAR = 45, LOST = 26;

/** The way to wherever you're going, by road if you're driving. Worked out once and then followed, until you leave it. */
export class Route {
  /** From just ahead of you to the end. Empty when there's nothing to say but straight on. */
  way: XZ[] = [];
  /** Metres to go, along it. */
  far = 0;
  /** What the arrow points at. */
  next: At = { x: 0, z: 0 };
  private to: XZ | null = null;
  private driving = false;
  private wait = 0;

  constructor(private roads: Paths, private walks: Paths) {}

  /** One that's been laid out already. */
  lay(way: XZ[], next: At, far: number) { this.way = way; this.next = next; this.far = far; this.to = null; }
  clear() { this.way = []; this.to = null; }

  /** `lead` is how far along it to look: further when you're going faster. */
  update(dt: number, at: At, goal: At, driving: boolean, lead: number) {
    const straight = Math.hypot(goal.x - at.x, goal.z - at.z);
    this.far = straight; this.next = goal; this.wait -= dt;
    if (straight < NEAR) { this.clear(); return; }
    const moved = !this.to || Math.hypot(this.to[0] - goal.x, this.to[1] - goal.z) > 12 || driving !== this.driving;
    if (moved) this.plan(at, goal, driving);
    let k = this.along(at);
    if (k.off > LOST && this.wait <= 0) { this.plan(at, goal, driving); k = this.along(at); }
    if (this.way.length < 2) return;
    // Behind you now
    if (k.i) this.way.splice(0, k.i);
    let seen = false, x = k.x, z = k.z, ahead = lead;
    this.far = k.off;
    for (let i = 1; i < this.way.length; i++) {
      const [a, b] = this.way[i], d = Math.hypot(a - x, b - z);
      this.far += d;
      if (!seen && (ahead <= d || i === this.way.length - 1)) { const t = d ? Math.min(1, ahead / d) : 1; this.next = { x: x + (a - x) * t, z: z + (b - z) * t }; seen = true; }
      ahead -= d; x = a; z = b;
    }
  }

  private plan(at: At, goal: At, driving: boolean) {
    this.driving = driving; this.wait = 1.5; this.to = [goal.x, goal.z];
    const way = (driving ? this.roads : this.walks).between([at.x, at.z], this.to);
    this.way = way.length > 1 ? [[at.x, at.z], ...way] : [];
  }
  /** Where you've got to on it. Only looks a little way on, so a road doubling back isn't mistaken for having got there. */
  private along(at: At) {
    let best = { i: 0, x: at.x, z: at.z, off: Infinity }, gone = 0;
    for (let i = 0; i < this.way.length - 1 && gone < 90; i++) {
      const [ax, az] = this.way[i], [bx, bz] = this.way[i + 1], dx = bx - ax, dz = bz - az, l = dx * dx + dz * dz || 1e-9;
      const t = Math.max(0, Math.min(1, ((at.x - ax) * dx + (at.z - az) * dz) / l)), x = ax + dx * t, z = az + dz * t, off = Math.hypot(at.x - x, at.z - z);
      if (off < best.off - 0.01) best = { i, x, z, off };
      gone += Math.sqrt(l);
    }
    return best;
  }
}
