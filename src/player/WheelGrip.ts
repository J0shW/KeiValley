import { clamp, damp, lerp, smoothstep } from '../core/math';

/** Where each hand likes to be, as an angle round the rim from the top towards the driver's right. */
const HOME = 1.15;
/** How far a hand goes with the wheel before it lets go, and how far back it reaches for a new hold. */
const REACH = 0.62, FRESH = 0.4;
const REGRIP = 0.17; // seconds

interface Hold { home: number; /** The spot on the rim being held, turning with it. */ spot: number; from: number; t: number }

/** Two hands on a steering wheel. They turn with it, and take a new hold one at a time when it goes further than an arm can. */
export class WheelGrip {
  /** Right, then left: where on the rim, and how far off it (0 to 1) while changing hold. */
  readonly hands = [{ angle: HOME, lift: 0 }, { angle: -HOME, lift: 0 }];
  private holds: Hold[] = [HOME, -HOME].map((home) => ({ home, spot: home, from: home, t: 1 }));
  private last = 0;

  /** `turn` is the wheel's own angle, measured the same way. */
  update(dt: number, turn: number) {
    const still = 1 - smoothstep(0.1, 0.8, Math.abs(turn - this.last) / Math.max(dt, 0.001));
    this.last = turn;
    this.holds.forEach((h, i) => {
      const off = h.spot + turn - h.home, out = this.hands[i];
      if (h.t >= 1 && Math.abs(off) > REACH && this.holds[1 - i].t >= 1) {
        h.from = h.home + clamp(off, -REACH, REACH);
        h.spot = h.home - Math.sign(off) * FRESH - turn;
        h.t = 0;
      }
      if (h.t < 1) {
        h.t = Math.min(1, h.t + dt / REGRIP);
        out.angle = lerp(h.from, h.home + clamp(h.spot + turn - h.home, -REACH, REACH), smoothstep(0, 1, h.t));
      } else {
        // Drift back to a comfortable hold when there's nothing to steer round
        h.spot -= off * damp(1.6, dt) * still;
        out.angle = h.home + clamp(h.spot + turn - h.home, -REACH, REACH);
      }
      out.lift = Math.sin(h.t * Math.PI);
    });
  }
}
