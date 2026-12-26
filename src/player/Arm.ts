import { Euler, Matrix4, Quaternion, Vector3, type Bone as Joint } from 'three';
import { clamp, lerp, smoothstep } from '../core/math';
import { ARM_OUT, type Bone } from './rig';

/** Wrist to the middle of the palm, in metres. */
export const PALM = 0.07;
const REST = [-1, 1].map((s) => new Quaternion().setFromEuler(new Euler(0, 0, s * ARM_OUT, 'XZY')));
const to = new Vector3(), elbow = new Vector3(), fore = new Vector3(), from = new Vector3(), dir = new Vector3(), x = new Vector3(), y = new Vector3(), z = new Vector3();
const frame = new Matrix4(), want = new Quaternion(), clav = new Quaternion(), turned = new Euler(), DOWN = new Vector3(0, -1, 0);

export interface Reach {
  /** Which way the elbow points: outwards, up, forwards. */
  elbow?: [number, number, number];
  /** Roll of the forearm: 0 has the palm facing in, 1.5 facing down or away, -1.5 facing up. */
  turn?: number;
  /** Bend of the wrist: + folds the palm in. Left out, the palm lies on the line from the shoulder. */
  wrist?: number;
  /** How far past the wrist the thing being touched is. */
  palm?: number;
}

/**
 * An arm, from the collarbone to the hand. Poses are blended one over another as a direction for the upper arm (measured
 * against the chest), a bend and a turn of the wrist; `settle` then works out what every joint has to do about it.
 */
export class Arm {
  readonly side: -1 | 1;
  private q = new Quaternion();
  private bend = 0.2;
  private turn = 0;
  private flex = 0;
  private tilt = 0;
  /** How things stood last frame. */
  private shown = { q: new Quaternion(), bend: 0, turn: 0 };
  private fresh = true;
  private rest: Quaternion;
  private L1: number;
  private L2: number;

  constructor(private bones: Record<Bone, Joint>, private s: 'L' | 'R') {
    this.side = s === 'L' ? 1 : -1;
    this.rest = REST[s === 'L' ? 1 : 0];
    this.L1 = -this.j('fore').position.y; this.L2 = -this.j('hand').position.y;
    this.j('hand').rotation.order = 'YXZ';
  }
  private j(b: 'clav' | 'delt' | 'arm' | 'elb' | 'fore' | 'twist' | 'hand') { return this.bones[`${b}${this.s}`]; }

  /** Hanging and swinging: forwards, inwards, outwards, and the bend of the elbow. Start each frame with this. */
  hang(forward: number, inward: number, out: number, bend: number, turn: number) {
    this.q.setFromEuler(turned.set(-forward, -this.side * inward, this.side * out, 'XZY'));
    this.bend = bend; this.turn = turn; this.flex = -0.06; this.tilt = -this.side * 0.05;
  }
  /** The same, laid over whatever came before. */
  lay(a: number, forward: number, inward: number, out: number, bend: number, turn: number) {
    this.q.slerp(want.setFromEuler(turned.set(-forward, -this.side * inward, this.side * out, 'XZY')), a);
    this.bend = lerp(this.bend, bend, a); this.turn = lerp(this.turn, turn, a); this.flex = lerp(this.flex, 0, a);
  }

  /** Shoulders rise as an arm goes up, and come round as it goes forward. */
  private girdle(q: Quaternion) {
    dir.copy(DOWN).applyQuaternion(q);
    const lift = smoothstep(0.75, 2.7, Math.acos(clamp(-dir.y, -1, 1))) * 0.5, round = clamp(dir.z, -0.6, 1) * 0.2;
    return clav.setFromEuler(turned.set(0, -this.side * round, this.side * lift, 'YZX'));
  }
  /** Where the shoulder has got to. */
  private shoulder(q: Quaternion) { return from.copy(this.j('arm').position).applyQuaternion(this.girdle(q)).add(this.j('clav').position); }

  /** Bring the palm to a point, given in the chest's own space. `a` blends from the pose so far. */
  reach(at: Vector3, a: number, o: Reach = {}) {
    if (a < 0.002) return;
    const [ex, ey, ez] = o.elbow ?? [0.45, -1, -0.15], palm = o.palm ?? PALM, { L1, L2 } = this;
    want.copy(this.q); let bend = 0, line = 0;
    // The shoulder shifts with the arm, so go round a few times
    for (let n = 0; n < 3; n++) {
      to.copy(at).sub(this.shoulder(want));
      const far = clamp(to.length() - palm, 0.13, (L1 + L2) * 0.992);
      to.normalize();
      elbow.set(this.side * ex, ey, ez); elbow.addScaledVector(to, -elbow.dot(to)).normalize();
      const c = clamp((L1 * L1 + far * far - L2 * L2) / (2 * L1 * far), -1, 1);
      elbow.multiplyScalar(Math.sqrt(1 - c * c)).addScaledVector(to, c);
      fore.copy(to).multiplyScalar(far).addScaledVector(elbow, -L1).normalize();
      bend = Math.acos(clamp(elbow.dot(fore), -1, 1)); line = Math.acos(clamp(fore.dot(to), -1, 1));
      // The arm runs down its own -y and the elbow folds towards +z
      y.copy(elbow).negate(); z.copy(fore).addScaledVector(elbow, -elbow.dot(fore)).normalize(); x.crossVectors(y, z);
      want.setFromRotationMatrix(frame.makeBasis(x, y, z));
    }
    this.q.slerp(want, a);
    this.bend = lerp(this.bend, bend, a); this.turn = lerp(this.turn, o.turn ?? 0, a);
    this.flex = lerp(this.flex, o.wrist === undefined ? line : 0, a); this.tilt = lerp(this.tilt, o.wrist === undefined ? 0 : -this.side * o.wrist, a);
  }

  /** Pass the pose on to the joints. No arm moves faster than muscles can; `most` is that in radians a second. */
  settle(dt: number, most = 11) {
    const step = this.fresh ? Infinity : most * dt, last = this.shown, off = this.q.angleTo(last.q);
    if (off > step) this.q.copy(want.copy(last.q).slerp(this.q, step / off));
    this.bend = clamp(this.bend, last.bend - step, last.bend + step); this.turn = clamp(this.turn, last.turn - step, last.turn + step);
    last.q.copy(this.q); last.bend = this.bend; last.turn = this.turn; this.fresh = false;
    const { side, bend, turn } = this, c = this.j('clav'), arm = this.j('arm'), elb = this.j('elb');
    c.quaternion.copy(this.girdle(this.q));
    arm.quaternion.copy(clav.invert()).multiply(this.q);
    this.j('delt').quaternion.copy(this.rest).slerp(arm.quaternion, 0.5);
    this.j('fore').rotation.set(-bend, 0, 0);
    elb.rotation.set(-bend / 2, 0, 0); elb.position.z = -0.011 * Math.sin(Math.min(bend, 2.4) / 2); // the point of the elbow
    this.j('twist').rotation.set(0, -side * turn * 0.62, 0);
    this.j('hand').rotation.set(this.flex, -side * turn, this.tilt);
  }
}
