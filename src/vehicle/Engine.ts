import { clamp, damp, lerp } from '../core/math';

/**
 * The 658 cc four from a 1992 Sambar: 40 PS at 6500 rpm, 54 N·m at 3500, through a five-speed
 * box with an extra-low crawler. The driver changes gear on their own.
 */
export const ENGINE = {
  /** rpm, N·m at full throttle */
  torque: [[800, 36], [2000, 48], [3500, 54], [5000, 50], [6500, 42.6], [7200, 0]],
  /** Extra-low, then first to fifth. */
  gears: [5.888, 4.09, 2.47, 1.615, 1.125, 0.861],
  reverse: 5.866,
  final: 5.7,
  /** What reaches the road, and what thirty years have left of the engine. */
  efficiency: 0.85,
  condition: 0.88,
  idle: 900,
  /** The driver has some sympathy, and eases off by this many revs. */
  polite: 6100,
  /** The clutch slips to hold at least this when pulling away. */
  launch: 1700,
  /** How long the drive is cut while changing gear, in seconds. */
  shift: 0.38,
};

const LOWEST = 0, FIRST = 1;

/** Turns the pedal into a push at the wheels, in newtons, picking gears along the way. */
export class Engine {
  gear = FIRST;
  rpm = ENGINE.idle;
  /** How hard it's working, 0 to 1, for the sound. */
  load = 0;
  private pedal = 0;
  private cut = 0;
  private hill = 0;

  constructor(private wheelRadius: number) {}

  private rpmAt(speed: number, ratio: number) { return (Math.abs(speed) / this.wheelRadius) * ratio * ENGINE.final * (30 / Math.PI); }

  /** Full-throttle push in a given gear at a given speed. */
  private push(speed: number, ratio: number) {
    const { torque: T, launch, polite, final, efficiency, condition } = ENGINE;
    const rpm = Math.max(this.rpmAt(speed, ratio), launch);
    const i = T.findIndex(([r]) => r >= rpm);
    if (i < 0) return 0;
    const [r0, t0] = T[i - 1], [r1, t1] = T[i];
    return (lerp(t0, t1, (rpm - r0) / (r1 - r0)) * ratio * final * efficiency * condition * clamp((polite - rpm) / 400, 0, 1)) / this.wheelRadius;
  }

  /**
   * @param pedal    -1 (reverse) to 1
   * @param mass     everything being moved, load included
   * @param resist   what the hill and the ground are taking away, in m/s²
   */
  step(dt: number, speed: number, pedal: number, mass: number, resist: number) {
    const { gears, reverse, idle, launch } = ENGINE;
    this.pedal = lerp(this.pedal, pedal, damp(pedal === 0 || pedal * this.pedal < 0 ? 14 : 5, dt));
    this.hill = lerp(this.hill, resist, damp(4, dt));
    this.cut = Math.max(0, this.cut - dt);
    const back = pedal < 0;
    if (back) this.gear = FIRST;
    else if (!this.cut) this.choose(speed, pedal, mass);

    const ratio = back ? reverse : gears[this.gear], rpm = this.rpmAt(speed, ratio);
    this.rpm = lerp(this.rpm, Math.max(rpm, idle + (launch - idle) * Math.abs(this.pedal)), damp(12, dt));
    this.load = this.cut ? 0 : Math.abs(this.pedal);
    return this.cut || pedal === 0 ? 0 : this.push(speed, ratio) * this.pedal;
  }

  private choose(speed: number, pedal: number, mass: number) {
    const { gears, shift } = ENGINE, g = this.gear, v = Math.max(0, speed);
    /** Spare acceleration in a gear once the hill has had its share. */
    const spare = (k: number) => this.push(v, gears[k]) / mass - this.hill;
    const rpm = this.rpmAt(v, gears[g]);
    if (v < 1) { this.gear = pedal > 0 && spare(FIRST) < 0.5 ? LOWEST : v < 0.3 ? FIRST : g; return; }
    if (pedal > 0) {
      // Up when it's revving and the next gear can still pull; otherwise hang on to this one.
      if (g < gears.length - 1 && rpm > 4900 - 325 * g && spare(g + 1) > (g === LOWEST ? 0.7 : 0.3)) { this.gear++; this.cut = shift; return; }
      // Down when it's labouring.
      if (g > LOWEST && this.rpmAt(v, gears[g - 1]) < 5300 && spare(g) < 0.08 && spare(g - 1) > spare(g)) { this.gear--; this.cut = shift * 0.8; return; }
    }
    if (g > FIRST && rpm < 1900) this.gear--;
  }

  /** 0 at rest to 1 at the red line. */
  get revs() { return clamp(this.rpm / 6500, 0, 1.1); }
}
