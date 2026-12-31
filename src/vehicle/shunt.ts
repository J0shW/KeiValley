import { Vector3 } from 'three';
import { clamp, damp } from '../core/math';
import { RAPIER } from '../core/Physics';

/** How far a knock can put anybody out of their line, sideways (m) and round (radians). */
const FAR = 1.1, ROUND = 0.6;
/** What tyres going sideways do about it, m/s² and rad/s². */
const SCRUB = 6.5, SCREW = 5;
/** Bodywork gives rather than bounces; paint drags on paint. */
const BOUNCE = 0.08, SCRAPE = 0.22;
/** However hard it is, nobody is thrown back faster than this, m/s. */
const SHOVED = 2.4;
/** Most of a blow is taken up at once, and the rest in the next few steps, so nothing in the bed leaves it. */
const AT_ONCE = 0.5;

/** Other vehicles keep to a line. This is how far a knock has put one of them off it, until it drives back on. */
export class Shunt {
  /** To their left, and turned to their left. */
  side = 0; turn = 0;
  slide = 0; spin = 0;
  /** Of the body on its springs. */
  pitch = 0; roll = 0; private dip = 0; private sway = 0;
  clear() { this.side = this.turn = this.slide = this.spin = this.pitch = this.roll = this.dip = this.sway = 0; }
  update(dt: number, speed: number) {
    if (!dt) return;
    const slower = (v: number, by: number) => Math.sign(v) * Math.max(0, Math.abs(v) - by * dt), going = Math.min(1, Math.abs(speed) / 6);
    this.side += this.slide * dt; this.turn += this.spin * dt; this.slide = slower(this.slide, SCRUB); this.spin = slower(this.spin, SCREW);
    if (Math.abs(this.side) > FAR) { this.side = Math.sign(this.side) * FAR; this.slide = 0; } if (Math.abs(this.turn) > ROUND) { this.turn = Math.sign(this.turn) * ROUND; this.spin = 0; }
    // Nobody slides back sideways: they have to be moving to steer out of it
    this.side *= 1 - damp(1.1 * going, dt); this.turn *= 1 - damp(3 * going, dt);
    this.dip += (-this.pitch * 130 - this.dip * 9) * dt; this.pitch = clamp(this.pitch + this.dip * dt, -0.09, 0.09);
    this.sway += (-this.roll * 110 - this.sway * 8) * dt; this.roll = clamp(this.roll + this.sway * dt, -0.12, 0.12);
  }
  hit(ahead: number, side: number, spin: number) { this.slide = clamp(this.slide + side, -5, 5); this.spin = clamp(this.spin + spin, -2.6, 2.6); this.dip += clamp(ahead * 0.22, -0.9, 0.9); this.sway += clamp(side * 0.35, -1.2, 1.2); }
}

/** Anything on the road that isn't you. `yaw` is the way their line goes. */
export interface Knockable { position: Vector3; yaw: number; speed: number; dazed: number; size: { W: number; L: number; H: number }; shunt: Shunt }
/** Half your width and length. */
export interface Outline { side: number; end: number }

const weigh = ({ W, L, H }: Knockable['size']) => Math.max(230, W * L * H * 88);

/**
 * You and other vehicles. They're moved along lines, so the physics alone would treat them as walls. Here both sides
 * have a weight: a blow is shared between the two, at the place where they touched, so a nudge on the back corner
 * swings somebody round, a scooter gives way, and a bus doesn't.
 */
export function knock(others: Knockable[], body: RAPIER.RigidBody, yaw: number, half: Outline, onHorn: (at: Vector3) => void, daze = 1.8) {
  const p = body.translation(), com = body.worldCom(), v = body.linvel(), w = body.angvel(), m = body.mass(), I = (m * (half.end ** 2 + half.side ** 2)) / 3 * 1.1;
  let hit = false;
  for (const c of others) {
    const cx = c.position.x, cz = c.position.z; if (Math.abs(c.position.y - p.y) > 2 || Math.hypot(cx - p.x, cz - p.z) > 12) continue;
    const { shunt } = c, hw = c.size.W / 2, hl = c.size.L / 2, his = c.yaw + shunt.turn, dx = p.x - cx, dz = p.z - cz, t = yaw - his, C = Math.abs(Math.cos(t)), S = Math.abs(Math.sin(t));
    // The way out is wherever they overlap least. It points from them to you
    let deep = 1e9, nx = 0, nz = 0;
    for (const [a, reach] of [[his, hl + half.end * C + half.side * S], [his + Math.PI / 2, hw + half.end * S + half.side * C], [yaw, half.end + hl * C + hw * S], [yaw + Math.PI / 2, half.side + hl * S + hw * C]]) {
      const x = Math.sin(a), z = Math.cos(a), d = dx * x + dz * z, over = reach + 0.02 - Math.abs(d);
      if (over < deep) { deep = over; nx = d < 0 ? -x : x; nz = d < 0 ? -z : z; }
    }
    if (deep <= 0) continue;
    // Where they touch: the middle of whichever corners are inside the other's outline
    let px = 0, pz = 0, n = 0;
    const corners = (ox: number, oz: number, a: number, e: number, s: number, qx: number, qz: number, b: number, e2: number, s2: number) => {
      const sa = Math.sin(a), ca = Math.cos(a), sb = Math.sin(b), cb = Math.cos(b);
      for (const i of [-1, 1]) for (const j of [-1, 1]) { const x = ox + sa * e * i + ca * s * j, z = oz + ca * e * i - sa * s * j, rx = x - qx, rz = z - qz; if (Math.abs(rx * sb + rz * cb) < e2 + 0.06 && Math.abs(rx * cb - rz * sb) < s2 + 0.06) { px += x; pz += z; n++; } }
    };
    corners(p.x, p.z, yaw, half.end, half.side, cx, cz, his, hl, hw); corners(cx, cz, his, hl, hw, p.x, p.z, yaw, half.end, half.side);
    if (n) { px /= n; pz /= n; } else { px = (p.x + cx) / 2; pz = (p.z + cz) / 2; }

    const fx = Math.sin(c.yaw), fz = Math.cos(c.yaw), lx = fz, lz = -fx, M = weigh(c.size), J = (M * (hl * hl + hw * hw)) / 3, ax = px - com.x, az = pz - com.z, bx = px - cx, bz = pz - cz;
    // How the two surfaces are moving past each other there: yours less theirs
    const ux = v.x + w.y * az - (fx * c.speed + lx * shunt.slide + shunt.spin * bz), uz = v.z - w.y * ax - (fz * c.speed + lz * shunt.slide - shunt.spin * bx), un = ux * nx + uz * nz, tx = -nz, tz = nx, ut = ux * tx + uz * tz;
    if (un < 0) {
      const heft = (x: number, z: number) => 1 / m + 1 / M + (az * x - ax * z) ** 2 / I + (bz * x - bx * z) ** 2 / J, before = v.x * nx + v.z * nz;
      const push = ((-un * (1 + BOUNCE)) / heft(nx, nz)) * (un < -0.5 ? AT_ONCE : 1), drag = clamp(-ut / heft(tx, tz), -SCRAPE * push, SCRAPE * push), jx = nx * push + tx * drag, jz = nz * push + tz * drag;
      // Theirs, in full
      c.speed = Math.max(Math.min(c.speed, -SHOVED), c.speed - (jx * fx + jz * fz) / M); shunt.hit(-(jx * fx + jz * fz) / M, -(jx * lx + jz * lz) / M, -(bz * jx - bx * jz) / J);
      // Yours, up to a point
      let k = 1; const gain = (jx * nx + jz * nz) / m; if (before + gain > SHOVED) k = clamp((SHOVED - before) / gain, 0, 1);
      v.x += (jx / m) * k; v.z += (jz / m) * k; w.y = clamp(w.y + ((az * jx - ax * jz) / I) * k, Math.min(w.y, -1.5), Math.max(w.y, 1.5)); hit = true;
      if (un < -1.5) { if (c.dazed <= 0) onHorn(c.position); }
      if (un < -1.2) c.dazed = Math.max(c.dazed, daze * Math.min(1, -un / 5));
    }
    // Ease apart what's left. They go sideways if they can, and otherwise you do the moving
    const across = nx * lx + nz * lz, room = Math.abs(shunt.side) < FAR - 0.02 || shunt.side * across > 0;
    if (Math.abs(across) > 0.5 && room) shunt.side -= Math.sign(across) * Math.min(0.03, deep * 0.25);
    else { const out = (v.x - fx * c.speed) * nx + (v.z - fz * c.speed) * nz, need = Math.min(0.7, deep * 3); if (out < need && out > -0.6) { v.x += nx * (need - out) * 0.4; v.z += nz * (need - out) * 0.4; hit = true; } }
  }
  if (hit) { body.setLinvel(v, true); body.setAngvel(w, true); }
}
